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

## Live LCD extension (ECLIPSE 0.3)

    F0 7D 46 4C 6F op F7
    F0 7D 46 4C 6F sequence reset [bytes...] F7

The Mac requests a full refresh with op 2 and renews with op 1 every ~192 ms in spare edit slots, allowing up to ~576 ms during continuous editing. The device stops capturing after 2.4 seconds without renewal. Sequence increments modulo 128, including empty keepalives. Reset 1 starts a new image with black pixels, a zeroed palette and no unfinished drawing. Reset 0 continues the stream. Discard incomplete state and request a refresh on a sequence gap or invalid data.

The firmware observes LCD writes, suppresses unchanged strips and queues compressed bytes in 16 KiB. USB packets carry up to 88 bytes of the stream, split at any byte. The main loop retries a full redraw on overflow. The audio interrupt does no encoding.

Each rectangle starts with five bytes. The first four hold the low seven bits of x, y, width and height. Bits 0–3 of byte five supply their respective high bits. Decode exactly width × height pixels in row order.

| Token | Decoding |
| --- | --- |
| 0–63 | One pixel from this palette index |
| 64–67 | One RGB565 pixel. Low two token bits give the top two color bits. Two following 7-bit bytes supply bits 13–7 and 6–0. Cache at the high six bits of the low 32 bits of color × 2654435761. |
| 68–126 | Repeat the previous pixel a further token − 67 times |
| 127 | Three following 7-bit bytes, least significant group first, give the total run length including the preceding pixel. |

The palette persists across rectangles. The first pixel of each rectangle must use a palette index or literal.
