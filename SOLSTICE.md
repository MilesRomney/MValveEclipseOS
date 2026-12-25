# SOLSTICE

A four-bank drone instrument for the **M-VAVE FM-1**, inspired by the ELTA SOLAR 42F. Each bank holds a pitch while you tune the next one. A pair of drifting saws, a sub octave, an upper fifth and filtered noise move independently in each bank. The four orbits show the modulation cycles, from roughly 11 to 43 seconds.

![SOLSTICE HOME in the NIGHT palette, rendered by the firmware UI test](docs/solstice.png)

**Experimental v0.1 · Hardware testing pending.** The host simulator exercises the digital signal path. Real-time headroom, physical controls, levels and the update and recovery paths still need validation on an FM-1. Back up the existing device before considering an update. The inherited DIRGE web installer targets upstream firmware.

## First sound

Start on HOME with the volume low. Count all keys from the left, including black keys. Press key 1, then key 8. Let the low C settle. Press key 2, then key 15 to add the fifth. Press key 3, then key 20 for the octave. Tap key 7 twice to sharpen that octave by two cents. Listen for the slow beating as the voices move past each other.

| Physical keys | Function on HOME |
| --- | --- |
| 1–4 · F3 through G♯3 | Select bank 1–4. The underline follows the selected bank. |
| 5 · A3 | Release the selected bank. |
| 6 and 7 · A♯3 and B3 | Tune down or up one cent per tap, within ±99 cents. |
| 8–26 · C4 through F♯5 | Latch a pitch from C2 through F♯3. Tap the same pitch again to release it. |
| 27 · G5 | Release all four banks. Reverb tails continue. |

| Knob | What changes across the four banks |
| --- | --- |
| Mass | Blends in the octave below and the fifth above. |
| Drift | Widens the detuning and deepens slow pitch movement. |
| Light | Opens the low-pass filter and brings up the breathing noise layer. |
| Space | Sends more signal to the shared stereo reverb. |

For a longer wash, open FX → REVERB, choose VAULT and try SIZE 110. At 127 the reverb freezes. Lower SIZE to let it decay. Return to HOME to control the banks.

## Scope

The drones start off. They continue across page changes. The banks and four controls are session-only and separate from DIRGE's track presets, transport and project storage. The sequencer and external MIDI still address the original tracks. HOME takes over the regular keyboard and knob assignments. Existing button layers retain their shortcuts. The footer still names the underlying track. The fixed oscillator bank is digital and does not model the original instrument's analog circuitry.

## Build and test

Clone with the pinned synthesis engines. GitHub's source ZIP omits submodule contents.

```sh
git clone --recurse-submodules https://github.com/MilesRomney/MValveSolstice.git
cd MValveSolstice
python3 -m venv build/venv
. build/venv/bin/activate
python3 -m pip install pillow fonttools numpy
sh tests/solstice.sh
```

The test generates firmware tables, drives simulated key edges through the mixer, checks silence, tuning limits and releases, and runs 45 seconds with all controls at maximum. For the screen audit after generating the tables, run

```sh
mkdir -p build/verify/ppm
cc -DSOLSTICE -O1 -w -Ibuild/gen -Ifirmware/src -Itests tests/ui_render.c -lm -o build/verify-ui
build/verify-ui build/verify
```

The [firmware workflow](.github/workflows/ci.yml) uses the JieLi toolchain and bundled SDK files. See [build instructions](BUILDING.md). The package keeps the upstream filename `felucca.fwsc`. The [drone engine](firmware/src/solstice.h) runs before the shared effects and master stage. The [display](firmware/src/solar_display.h) reads its live state.

## Credits and license

Forked from [sinscum/DIRGE](https://github.com/sinscum/DIRGE/tree/59cf4b1e3b1e6fe72408756176fde4ae5e6c48ed), built on Hügelton's [Felucca](https://github.com/hugelton/Felucca). [Upstream overview](DIRGE.md) · [Inherited controls](MANUAL.md) · [Credits](CREDITS.md).

[GPL-3.0-only](LICENSE) with [third-party licenses](LICENSING.md). SOLSTICE is an independent community project.
