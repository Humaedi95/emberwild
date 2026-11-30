# 🌲 Emberwild — Survive the Wilds

[![Bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/Humaedi95/emberwild/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/Humaedi95/emberwild/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A 2D canvas survival game. You wake up alone in a wild forest with nothing
but an axe and a straw hat. Gather wood, berries and stone by day, build a
campfire and a shelter, eat to keep your hunger up — and when night falls,
wolves hunt. Firelight is your only friend. Survive **3 days** to win.

## How to play

Serve the `game/` folder with any static HTTP server and open
`game/index.html` in a desktop browser. No network requests, no build step.

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move |
| E (or click a tree / rock / bush) | Gather wood, stone, berries |
| Space | Swing your axe at wolves |
| Q | Eat a berry (+hunger, +health) |
| R | Eat meat (+hunger, +health) |
| 1 | Build a campfire — 5 wood + 3 stone (wolves fear the light) |
| 2 | Build a shelter — 8 wood + 4 stone (rest nearby to heal) |
| M | Mute / unmute |

**Survival rules:** hunger drains constantly — at zero, you starve. Nights
are cold and wolves prowl; staying near your campfire keeps you warm and
holds the wolves at bay. Rest near a shelter to slowly heal. Trees, rocks
and berry bushes regrow each dawn. Fall a wolf with your axe and it drops
meat.

## Screenshots

`1-dawn.jpg` is the cover: dawn over a built camp. Then gathering at
midday, the wolf hunt at night, and the finished shelter.

## Tech

- Plain JavaScript + Canvas 2D, no libraries, no external assets.
- All art is drawn in code (`game/src/render.js`); all sound is synthesized
  with WebAudio (`game/src/audio.js`) — no audio or image files.
- `game/src/config.js` — tuning; `world.js` — forest, wolves, day/night;
  `input.js` — keyboard + mouse; `scenes.js` — screenshot scene presets;
  `main.js` — game loop and player actions.

## License

MIT © 2026 A HUMAEDI. See [LICENSE](LICENSE).
