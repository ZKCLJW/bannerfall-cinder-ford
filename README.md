# ⚑ Bannerfall at Cinder Ford

An entry for the make.fun competition **Make the best turn-based tactics game**
(`best-turn-based-tactics-game-20261213-1600`): a complete, original tactics
battle in the desktop browser, static files only, no network requests.

Dawn over the River Sarn. Five of the Banner — a knight, a lancer, an archer,
a pyromancer and a cleric — hold the stone bridge at Cinder Ford against six
of the Ashen warband, warlord included. Break the whole warband before the
banner falls.

## How it plays

- **Turn order by speed.** Every round, all eleven units act in speed order;
  the order bar shows who has gone, who is acting, and who is still to come.
- **Move, then act.** Blue tiles are the reachable move (terrain costs:
  forest and hill cost 2, the river is impassable except at the bridge);
  red tiles are targets in range. Undo a move freely before acting.
- **Ranges matter.** Bows shoot 2–3 tiles (never point-blank), ember 1–2,
  and both reach one tile farther from a hill. Melee counterattacks when the
  defender survives and the attacker stands in its range.
- **Terrain decides.** Cinderwood gives +2 DEF, hills +1, and the old
  toll-tower fort heals 6 HP a round to whoever holds it.
- **One skill each.** Bulwark (+4 DEF stance), Charge (+5 after moving 3+),
  Longshot (+2 range, +4 damage, no counter), Ember Nova (splash damage),
  Mend (heal an ally 14 HP). A combat forecast shows damage, the counter,
  and whether the blow is lethal before you commit; 10% of hits crit ×1.5.
- **An enemy that thinks.** The Ashen AI scores every reachable tile by the
  best attack from it — damage, kills, counter-risk, terrain, priority
  targets — and otherwise advances on the bridge.
- Three difficulties (Story / Standard / Hard), keyboard cursor
  (arrows + Enter, Esc cancels, Space waits), synthesised WebAudio sound,
  and a battle log narrating every blow.

## Run it

Open `game/index.html` in desktop Chrome, or serve the folder:

```sh
python3 -m http.server -d game 8080   # then http://localhost:8080
```

Hand-in (copies `game/` and `screenshots/` out and writes `dossier.json`):

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Node 22+, standard library only; `vendor/makefun-game.ts` is the kit's copy,
unchanged.

## License

MIT

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ZKCLJW/bannerfall-cinder-ford/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ZKCLJW/bannerfall-cinder-ford/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
