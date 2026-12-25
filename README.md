# ECLIPSE OS

An instrument launcher and macOS control surface for the M-VAVE FM-1. The synth runs the audio engine. The Mac adds a live panel, per-bank controls, scene storage, optional USB monitoring and a local firmware library.

**Experimental v0.3** · FM-1 only · Device identity `FM-1_603` · USB name `Felucca`

## Play without the Mac

Hold **HOME for three seconds**. The ordinary settings menu appears first. Keep holding until ECLIPSE appears. Turn SELECT, then press PLAY to load or tap HOME to cancel.

| Mode | What it does |
| --- | --- |
| SOLSTICE | Four independent, latched drone banks and an orbital display. The default at power-on. |
| DIRGE | Loads the DRONE starting patch on the selected track and opens the regular four-track interface. |
| FELUCCA | Loads the classic ANALOG starting patch on the selected track and opens the regular four-track interface. |

All three share a single firmware, mixer, project and effects. Changing to a different synth mode releases the drones and replaces the selected track's sound via the normal undo-aware loader. Save your work first. This is not multiboot. Other firmware distributions require an update and a restart.

**First drone** — start with low volume. On SOLSTICE HOME tap the leftmost white key (F3), then the fifth white key (C4). Tap that pitch again to release. The highest white key (G5) releases all banks. A frozen reverb can keep ringing. [Full keyboard map](SOLSTICE.md).

## Build and launch the Mac app

Use a recent macOS with Xcode Command Line Tools and Python 3.13. The companion is a Swift AppKit application with a local WebKit display, CoreMIDI and AVFoundation. No web server or network connection is needed to play.

```sh
git clone --recurse-submodules https://github.com/MilesRomney/MValveEclipseOS.git
cd MValveEclipseOS
python3 -m venv build/venv
. build/venv/bin/activate
python -m pip install mido python-rtmidi pillow fonttools numpy
./companion/build.sh
open build/Eclipse.app
```

Keep the ad-hoc signed app in the checkout's build folder. The firmware installer uses that checkout's Python environment. The app connects to a single Felucca MIDI pair and checks for the ECLIPSE extension. Quit other MIDI editors while attached.

* **Panel** — click or hold buttons and keys, scroll up or down over any knob, or drag vertically. Physical presses light up their counterparts. The knob at MASTER controls Mac monitoring gain. Its tooltip shows the physical gain, which remains under hardware control. With v0.3 on both ends, the display mirrors the FM-1’s 240 × 240 LCD over USB, including menus and graphics. Click the screen to enlarge it and press Escape to close. The mirror can lag during large redraws. With v0.2 firmware, the panel shows a status summary.
* **Shift** — hold to reveal the SOLSTICE key map. Hover over a control for help or click Hints to keep the map visible.
* **Banks** — select a pitch, toggle the bank and change fine tuning, level, stereo position, modulation speed, noise and filter offset. Mass, Drift, Light and Space affect the whole instrument. Freeze selects VAULT at infinite size. Click again to let it decay.
* **Scenes** — save the four banks, macro controls, selection and reverb locally in the app. Recalling a scene can start sound. Wait for the settings to settle before playing. This does not back up a whole project or device.
* **Audio** — click Audio · FM-1 to route the Felucca USB input to built-in Mac speakers. Allow microphone access when macOS asks. This is the permission for USB input. No microphone fallback or recording. The synth mutes its local DAC, including headphones, while monitoring is active. A lost heartbeat releases virtual keys and restores the DAC within about 600 ms. The hardware volume may affect USB level. The click is local only.
* **Firmware** — import compatible .fwsc files or open the library folder. Packages are stored in ~/Library/Application Support/Eclipse/Firmware. Community projects are linked separately. Files in the local library are not redistributed here.

## Backups and firmware

Keep a full backup with its matching JSON metadata before a firmware change. [M-Flasher](https://github.com/jvitkauskas/m-flasher) can save and restore the whole flash. The app opens the default backup folder. It does **not** make an automatic backup before installing. Backups can contain factory calibration, pairing data and personal work. Keep them private.

The installer asks for confirmation, checks the model and supported loader or stock V15 hash, and queries the identity after reboot. Loader compatibility does not establish trust or guarantee a particular mod will work. Only install packages from trusted sources. Keep power and USB connected. Third-party firmware can overwrite settings, remove the live panel and require its own recovery procedure. Use a full matching backup for exact restoration.

[Build the firmware](BUILDING.md) · [USB protocol](companion/PROTOCOL.md) · [Upstream controls](MANUAL.md) · [CI](https://github.com/MilesRomney/MValveEclipseOS/actions)

After generating the headers, run `sh tests/eclipse.sh` with Node.js installed to exercise the audio path, 3-second launcher, normal settings hold, mode selection, cancellation, dial scrolling and pixel-for-pixel LCD mirroring. The [SOLSTICE UI audit](SOLSTICE.md) is also available.

## Lineage

Built on [MValveSolstice](https://github.com/MilesRomney/MValveSolstice), [DIRGE](https://github.com/sinscum/DIRGE) and [Felucca](https://github.com/hugelton/Felucca). Independent community project. [GPL-3.0-only](LICENSE) with [third-party terms](LICENSING.md) and [credits](CREDITS.md).
