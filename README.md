# Kitty & Wolfie

A blocky 3D island adventure for two best friends. Kitty is tiny and turns into a Persian cat, a T-Rex and a siren. Wolfie is tall and turns into a wolf, a dragon and a demon. Every shape can do something the others can't, so the island only makes sense together.

Runs in the browser on computers and phones. Nothing to install, no account, no server to pay for.

## Play together

1. Both open the game's web address.
2. Both pick a character and tap **Play online**.
3. The game shows who else is waiting: **Kitty is online**. Tap **Play together**, and the other taps **Let them in**. Done.

Next time you meet in the same room by yourselves, without asking. You can also send an invite link or a room code like `MOCHI-STAR-4821`: open the menu, then **Play together**. The same panel shows how good the connection is.

You can be in different cities or countries. If your friend is offline, the computer plays them and steps aside when they join.

On a phone, hold it sideways. Android goes fullscreen by itself. On iPhone, tap **Share → Add to Home Screen** and open the game from the new icon.

## What there is to do

- **Story:** find six heart shards in six corners of the island, mend the Heart Crystal, then cheer up King Grump in his castle in the clouds.
- **Shapes:** eat pirates as a siren, roar down walls as a T-Rex, fly as a dragon, walk on lava as a demon.
- **Build:** place and break blocks almost anywhere. Your friend sees it straight away.
- **Everything else:** fishing, cooking, picnics, four races, dance battles, daily treasure hunts, pets, farm errands, a wardrobe, photo mode, naps.

| | Computer | Phone |
| --- | --- | --- |
| Walk, run | W A S D, Shift | Left thumb, push further to run |
| Look | Mouse | Drag on the right side |
| Jump, swim up, fly | Space | Arrow button |
| Change shape | 1 2 3 4 | Pictures at the bottom |
| Attack, special moves | Click, Q, R | Big and small buttons |
| Build | F | Brick button |

The full list is in the game under **Menu → Controls**.

## Put it on GitHub Pages

1. Make a new **public** repository on GitHub and upload everything in this folder.
2. Open **Settings → Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
3. After a minute or two the game is live at `https://YOUR-NAME.github.io/REPOSITORY/`.

There is no build step. Push a change and it is live a minute later. Online play needs `https`, which Pages gives you.

## Run it on your own computer

```bash
npm start
```

Then open <http://localhost:5178>. Any static file server works.

```bash
npm test
```

`node tests/online-check.mjs` plays 20 seconds over the real relays and prints the delay.

## How online play works

- The two devices find each other through free public relay servers (HiveMQ, shiftr.io, EMQX, Mosquitto and Eclipse), then try to connect **directly** (WebRTC). Many mobile networks block that. Then the game is played through the two quickest relays at once, about 10 updates a second, and anything important is repeated until it is confirmed.
- **Lobby:** while you wait for a friend, everyone who has this web page open can see that a Kitty or a Wolfie is waiting, and on a phone or a computer. No names, no room code. Nobody gets in without your yes.
- Messages through the relays are encrypted with a key made from the room code. **Treat the code like a password:** anyone who has it can take the free spot in your room.
- A direct connection means the two devices can see each other's internet address, as in most video calls.
- The relays are free services run by other people, without any promise that they stay up. The game uses whichever of the five answer. To use your own, change `BROKERS` in `src/mqtt.js`.
- Saves live in each browser. Story progress and buildings are copied between you whenever you play together. Coins, bag and looks belong to each device.

## Inside

Plain JavaScript modules, no framework. `docs/DESIGN.md` explains the design, `src/main.js` is the way in.

Made with [three.js](https://threejs.org) (MIT). Fonts: Nunito and Pixelify Sans (SIL Open Font License). Licences are next to the files in `vendor/` and `fonts/`.
