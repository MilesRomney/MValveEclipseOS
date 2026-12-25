# ECLIPSE USB-MIDI extension v1

The existing Felucca editor frame is extended with one command. All values are unsigned 7-bit data bytes. Multi-byte values use least significant groups first.

    F0 7D 46 4C 6E [payload] F7

Only empty probes and polls reply. Pace traffic because the firmware shares one inbound SysEx buffer. The Mac app alternates polls and edits in 24 ms slots. Settings are applied on the device, then read back from subsequent polls. This is a single-client, best-effort link.

| Payload (decimal) | Effect |
| --- | --- |
| empty | Status probe, no input changes |
| 0 buttons[2] notes[4] monitor | Replace virtual held masks. Renew 600 ms lease. Monitor 1 mutes the DAC after the USB tap. |
| 1 encoder steps+64 | Signed encoder steps. SELECT, ALGO, PRESETS, K1–K4 in order from 0. |
| 2 index value | Set macro 0–3 to 0–127 |
| 3 bank field value[2] | Set bank 0–3. Fields 0–7 are gate (0/1), pitch (0–18), cents+99 (0–198), level, pan, orbit rate, noise and filter offset (0–127 each). |
| 4 mode | 0 SOLSTICE, 1 DIRGE, 2 FELUCCA. Use with care, this can replace the current sound. |
| 5 bank | Select bank 0–3 |
| 6 | Release all SOLSTICE gates |
| 7 field value | 0 reverb type (0–3), 1 size (0–127) |

Buttons from bit zero are FX, SCL, ENV, LFO, EDIT, GLO, HOME, SAVE, ARP, SEQ, PLAY, REC, OCT− and OCT+. Notes are F3–G5 from bit zero. Physical and virtual inputs combine before debouncing. Loss of the link releases virtual presses, not latched voices.

## Reply

| Offset | Contents |
| --- | --- |
| 0–3 | Protocol version 1, mode, launcher visible, highlighted mode |
| 4–7 | BPM[2], CPU %, selected track |
| 8–13 | Logical buttons[2], notes[4], including edges since last poll |
| 14–17 | Master gain, transport running, SOLSTICE home active, selected bank |
| 18–21 | Mass, Drift, Light, Space |
| 22–61 | Four 10-byte records with gate, pitch, cents+99[2], level, pan, speed, air, filter, orbit phase |
| 62–63 | Reverb type and size |
| 64 onward | Page and engine, each a NUL-terminated ASCII string |
