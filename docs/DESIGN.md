# Kitty & Wolfie: game design

Two best friends explore a blocky island, change into animals and monsters, and put a broken Heart Crystal back together.

## Decisions
- **Runs in a browser**, desktop and phone (landscape, fullscreen). Three.js, plain ES modules, no build step. GitHub Pages serves the folder as is.
- **Online for two from anywhere.** No game server. Devices meet through public MQTT relays using a room code, then talk directly over WebRTC. Strict phone networks block that, so the relays alone must be good enough to play on. Everything is AES-GCM encrypted with a key made from the room code.
- **Finding each other must not need a code.** Two people who both tap Play online see each other in a lobby. One asks, the other says yes, and the room code crosses the lobby sealed with one-time ECDH keys.
- **Alone?** The computer plays the other friend, and helps in quests that need their forms.
- **Adventure + building.** Any block can be placed or broken, quests and minigames on top.
- **Cute, never gory.** Lured pirates get gulped and burped back out in a bubble. Beaten enemies turn happy. No lives lost.

## Characters
| | Form | Passive | Skill 1 (Q) | Skill 2 (R) |
|---|---|---|---|---|
| Kitty 1.52 m | Human | - | Cheer (heal both) | Blow kiss |
| | Persian cat | double jump, wall climb, fits 1-block holes | Zoomies | Kitty sense (find treasure) |
| | T-Rex | big chomp | Roar (stun) | Stomp (breaks cracked rock) |
| | Siren | fastest swimmer | Siren song (lures men) | Gulp |
| Wolfie 1.83 m | Human | - | Whistle (friend comes to you) | Shield |
| | Wolf | fastest runner, Kitty can ride | Howl (scent trail) | Dig |
| | Dragon | flies, Kitty can ride | Fire breath | Wing gust |
| | Demon | walks in lava | Hellfire dash | Portal pair |

## World (384 x 384 x 80 blocks, same seed for everyone)
Village (centre), Whisper Forest (W), Sakura Hills (NW), Frosty Peaks (N), Mount Ember (NE), Dino Valley (E), Pirate Cove (S), Candy Meadow (SW), Cloud Castle (SE, in the sky).

## Shared state
Merges without a server, whichever friend played last:
- `edits`: block index -> [block id, time]; latest time wins.
- `flags`: quest and world progress as key -> number; highest wins. Counted goals use one flag per thing (`u.kitten.1`), so nothing counts twice.
- Coins, bag, wardrobe and pets belong to each player and stay on their device.
- One device (lowest id) runs the creatures and sends snapshots.

## Real time
- Relay mode: one packet about every 95 ms, sent through the two quickest relays. It holds the newest position, everything important that is not confirmed yet, and confirmations. Each relay has a budget per second, because EMQX drops everything above 10.
- `playout.js` shows a friend by measured time, not arrival time, stays only as far behind as arrival is uneven, and guesses up to 0.2 s ahead. Measured over real relays without a direct link: about 0.18 s behind.
- A direct link that goes silent for 2.6 s counts as broken. The relays take over and nothing important is lost.

## UI
Signature: a pixel heart in two halves, pink for Kitty and blue for Wolfie. The halves drift apart as the friends walk away from each other and click together when they are close.
Colours: ink `#2A2140`, Kitty `#FF7FB0`, Wolfie `#6C7BFF`, butter `#FFD66B`, milk `#FFF7FB`, leaf `#5CC98A`. Type: Pixelify Sans (display), Nunito (text).
