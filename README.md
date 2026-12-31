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

## Bluffing and house rules

On your turn you can look into the cylinder, where only you can see. Then pull the trigger yourself, or tell the next player it is empty and pass it on. They can believe you, or call you a liar and make you prove it. The computer players look, lie, get nervous and hold grudges too, and each of the ten has their own recorded voice.

Before a game you can turn bluffing off, load one to three rounds, and choose whether the cylinder is spun after every pull or only once.

Bare-hand tracking works too. Pick sitting or standing and set your height before you start, or change it at the table.

## Talking to the computer players

The game asks for your microphone when it opens. Say someone's name, or look at them, and talk: they turn to you and answer. Ask if they are lying, tell them to hurry, wish them luck, insult them. If you have just told somebody the chamber is empty, how you say it changes whether they believe you. If you say no name and look at nobody, whoever you last spoke to answers. They answer with lines recorded for them, so they pick the one that fits best. The "They answer" button next to the mic turns this off.

What you say is turned into words on your own device by Whisper (`src/listen.js`), about 110 MB that loads once in the background. The sound is never kept, and it is only sent to the other people in your room. `M` mutes the mic.

## Online rooms and voice

Online play needs the room server: `python3 server/server.py 9760` (Python 3, nothing to install), then open http://localhost:9760. The computer players work without it. Voice goes directly between players, so a few strict networks may block it.

## Windows build for Ruff Dogs (from a Mac)

Nothing is compiled: the `.exe` is the Ruff Dogs game program, and the game sits beside it. You need Python 3 (comes with Apple's command line tools) and the `ruff-dogs-launcher` folder.

1. Plug in the drive that holds `ruff-dogs-launcher`. If it isn't at `/Volumes/RUFF DOGS/Claude Atlas Games/ruff-dogs-launcher`, run `export RD_LAUNCHER="/path/to/ruff-dogs-launcher"`.
2. In this folder run `scripts/build_windows.sh`. It makes `build/windows/Cylinder VR/`:
   - `CylinderOfDoubtVR.exe`: the Windows x64 program
   - `game/`: the game and all its data
   - `ruffdogs-game.json`: tells the program which game to run
   - `ruffdogs.manifest.json`: app ID, version, launch arguments and exit codes
3. Run `scripts/build_windows.sh --install` instead to also drop it into the launcher's library folder (`RD_LIBRARY` changes where).
4. On the Windows PC, install Ruff Dogs once with `RuffDogsSetup.exe`, which adds the shared browser engine. Copy the whole `Cylinder VR` folder to `C:\Ruff Dogs Games\` and start `CylinderOfDoubtVR.exe`.

It exits with 0 when closed normally and 1 when the engine is missing. The script never publishes to the Ruff Dogs store.

## Tests

    node --test tests/*.test.mjs

## Assets

Characters are built from MakeHuman's CC0 assets by `tools/build_cast.py`. The revolver (`tools/build_gun.py`) and every sound (`src/sfx.js`, `tools/render_sounds.mjs`) are made by the scripts in this repository. The computer players' lines are acted by Qwen3-TTS (Apache 2.0) through `tools/build_voices.py`. three.js is MIT licensed.

Speech is understood with OpenAI's Whisper (base.en), run by Transformers.js (Apache 2.0, loaded from a public mirror) and ONNX Runtime Web (MIT, in `vendor/whisper` with the model).
