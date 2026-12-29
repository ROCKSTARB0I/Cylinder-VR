# Cylinder VR

A VR horror game about Russian roulette for 2 to 6 players. Load one round, close the cylinder, spin it, raise it, squeeze. If you live, spin it again and pass it on. **Mature 17+: graphic gun violence, blood and gore.**

**Play:** https://rockstarb0i.github.io/Cylinder-VR/ (Meta Quest Browser, a PC headset, or any desktop browser)

## Controls

| | VR | Mouse |
|---|---|---|
| Pick up the revolver | Squeeze the grip near it (hold) | Click it |
| Load | Take the round in your other hand and push it into a chamber | Click the round, then a chamber |
| Close | Flick your wrist, or press A/X | Click the cylinder |
| Spin | Swipe the cylinder with your other hand | Click the cylinder |
| Fire | Hold it to your head and squeeze the trigger | Click to raise, then hold the button |

Bare-hand tracking works too. Pick sitting or standing and set your height before you start, or change it at the table.

## Online rooms and voice

Online play needs the room server: `python3 server/server.py 9760` (Python 3, nothing to install), then open http://localhost:9760. The computer players work without it. Voice goes directly between players, so a few strict networks may block it.

## Tests

    node --test tests/*.test.mjs

## Assets

Characters are built from MakeHuman's CC0 assets by `tools/build_cast.py`. The revolver (`tools/build_gun.py`) and every sound (`src/sfx.js`, `tools/render_sounds.mjs`) are made by the scripts in this repository. three.js is MIT licensed.
