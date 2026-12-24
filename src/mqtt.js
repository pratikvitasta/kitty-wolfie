// A tiny MQTT 3.1.1 client (QoS 0) and the public relays the game uses.
const te = new TextEncoder(), td = new TextDecoder();

// r = messages per second we allow ourselves. EMQX silently drops everything above 10 per second.
// Port 443 relays also work on networks that block unusual ports. shiftr's public/public login is its published guest login.
export const BROKERS = [
  { u: 'wss://broker.hivemq.com:8884/mqtt', r: 14 },
  { u: 'wss://public.cloud.shiftr.io:443/mqtt', r: 12, user: 'public', pass: 'public' },
  { u: 'wss://broker.emqx.io:8084/mqtt', r: 7 },
  { u: 'wss://test.mosquitto.org:8081/mqtt', r: 10 },
  { u: 'wss://mqtt.eclipseprojects.io:443/mqtt', r: 10 },
];
export const mq = {
  len(n) { const o = []; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return o; },
  str(s) { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b]; },
  packet(head, body) { return new Uint8Array([head, ...mq.len(body.length), ...body]); },
  connect(id, user, pass) { return mq.packet(0x10, [...mq.str('MQTT'), 4, 2 | (user ? 0xc0 : 0), 0, 45, ...mq.str(id), ...(user ? [...mq.str(user), ...mq.str(pass)] : [])]); },
  subscribe(topics) { return mq.packet(0x82, [0, 1, ...[].concat(topics).flatMap((t) => [...mq.str(t), 0])]); },
  unsubscribe(topic) { return mq.packet(0xa2, [0, 2, ...mq.str(topic)]); },
  publish(topic, data) { const t = mq.str(topic), l = mq.len(t.length + data.length), u = new Uint8Array(1 + l.length + t.length + data.length); u[0] = 0x30; u.set(l, 1); u.set(t, 1 + l.length); u.set(data, 1 + l.length + t.length); return u; },
  // Split a byte stream into packets. Returns [packets, rest].
  parse(buf) {
    const out = []; let i = 0;
    while (i < buf.length) {
      let n = 0, m = 1, j = i + 1, b; do { if (j >= buf.length) return [out, buf.slice(i)]; b = buf[j++]; n += (b & 127) * m; m *= 128; } while (b & 128);
      if (j + n > buf.length) return [out, buf.slice(i)];
      const type = buf[i] >> 4, body = buf.subarray(j, j + n); if (type === 3) { const tl = (body[0] << 8) | body[1], q = (buf[i] >> 1) & 3; out.push({ type, topic: td.decode(body.subarray(2, 2 + tl)), data: body.slice(2 + tl + (q ? 2 : 0)) }); } else out.push({ type, body: body.slice() }); i = j + n;
    }
    return [out, new Uint8Array(0)];
  },
};

// One connection to one relay. It reconnects by itself and remembers which topics we listen to.
export class Relay {
  constructor(b, onData, onState) { this.b = b; this.onData = onData; this.onState = onState; this.topics = new Set(); this.up = false; this.ms = 0; this.tries = 0; this.dead = false; this.open(); }
  open() {
    if (this.dead) return; let ws; try { ws = new WebSocket(this.b.u, 'mqtt'); } catch { return; } this.ws = ws; ws.binaryType = 'arraybuffer'; this.on = false; let rest = new Uint8Array(0);
    const kill = setTimeout(() => ws.close(), 9000);
    ws.onopen = () => ws.send(mq.connect('kw' + Math.random().toString(36).slice(2, 12), this.b.user, this.b.pass));
    ws.onmessage = (e) => {
      this.at = Date.now(); const d = new Uint8Array(e.data), b = new Uint8Array(rest.length + d.length); b.set(rest); b.set(d, rest.length); const [ps, r] = mq.parse(b); rest = r;
      for (const p of ps) {
        if (p.type === 2) { if (p.body[1]) { ws.close(); return; } this.on = true; if (this.topics.size) ws.send(mq.subscribe([...this.topics])); }
        else if (p.type === 9) { clearTimeout(kill); if (!this.up) { this.up = true; this.tries = 0; clearInterval(this.ping); this.ping = setInterval(() => { if (Date.now() - this.at > 60000) ws.close(); else if (ws.readyState === 1) ws.send(new Uint8Array([0xc0, 0])); }, 25000); } this.onState(this); }
        else if (p.type === 3) this.onData(p.data, this, p.topic);
      }
    };
    ws.onclose = () => { clearTimeout(kill); clearInterval(this.ping); const was = this.up; this.up = this.on = false; if (was) this.onState(this); if (!this.dead) this.again = setTimeout(() => this.open(), Math.min(15000, 1500 * 2 ** this.tries++)); };
  }
  sub(t) { if (this.topics.has(t)) return; this.topics.add(t); if (this.on && this.ws.readyState === 1) this.ws.send(mq.subscribe(t)); }
  unsub(t) { if (this.topics.delete(t) && this.on && this.ws.readyState === 1) this.ws.send(mq.unsubscribe(t)); }
  send(t, d) { if (this.up && this.ws.readyState === 1 && this.ws.bufferedAmount < 60000) { this.ws.send(mq.publish(t, d)); return true; } return false; }
  // A phone that slept may hold a dead socket: swap it for a new one right away.
  wake() { if (this.dead) return; if (this.up && Date.now() - this.at < 4000) return; const w = this.ws; if (w) { w.onclose = w.onmessage = w.onopen = null; try { w.close(); } catch { /* was not open yet */ } } clearInterval(this.ping); clearTimeout(this.again); this.up = this.on = false; this.tries = 0; this.open(); }
  close() { this.dead = true; clearTimeout(this.again); clearInterval(this.ping); if (this.ws) this.ws.close(); }
}
