/* SPDX-License-Identifier: GPL-3.0-only
 * SOLSTICE. Keys and rendering run on the audio thread. The foreground
 * updates only byte-sized controls and samples the bank state for display.
 * Phase is unsigned turns, envelope is Q15, sample rate is 44100 Hz. */
typedef struct {
    uint32_t phase[4];
    volatile uint32_t orbit;
    int32_t level, low, air;
    volatile uint8_t on, key;
    volatile int8_t cents;
} solar_bank;
static solar_bank solar[4];
static volatile uint8_t solar_mode, solar_launch, solar_choice;
/* Per bank: level, pan, orbital speed, air, filter offset. */
static volatile uint8_t solar_ext[4][5] = {
    {108,42,64,32,64}, {108,56,64,32,64}, {108,70,64,32,64}, {108,84,64,32,64}
};
static volatile uint8_t solar_home, solar_sel;
static volatile uint8_t solar_knob[4] = {74, 42, 54, 80};
static uint32_t solar_seed = 38473;

static void solar_key(uint32_t k)
{
    solar_bank *b = solar + solar_sel;
    if (k < 4) solar_sel = (uint8_t)k;
    else if (k == 4) b->on = 0;
    else if (k == 5) { if (b->cents > -99) b->cents--; }
    else if (k == 6) { if (b->cents < 99) b->cents++; }
    else if (k == 26) {
        for (k = 0; k < 4; ++k) solar[k].on = 0;
    } else if (k < 27) {
        b->on = !(b->on && b->key == k - 7);
        b->key = (uint8_t)(k - 7);
    }
}

static void solar_turn(uint32_t k, int32_t steps)
{
    int32_t v = solar_knob[k] + steps;
    solar_knob[k] = (uint8_t)(v < 0 ? 0 : v > 127 ? 127 : v);
}

static void solar_render(int32_t *left, int32_t *right, int32_t *rev, uint32_t n)
{
    /* C2 through F#3. One octave below the pair, one fifth above. */
    static const uint32_t pitch[] = {6370030, 6748811, 7150117, 7575285, 8025735, 8502970, 9008582, 9544261, 10111792, 10713070, 11350103, 12025015, 12740059, 13497623, 14300233, 15150569, 16051469, 17005939, 18017165};
    uint32_t j, i;
    int32_t mass = solar_knob[0], drift = solar_knob[1];
    int32_t light = solar_knob[2], space = solar_knob[3];
    for (j = 0; j < 4; ++j) {
        solar_bank *b = solar + j;
        int32_t a, wobble, hz, delta, cut, pan;
        if (!b->on && !b->level) continue;
        /* Free-running triangle, periods about 11 to 43 seconds. */
        int32_t gain = solar_ext[j][0], air = solar_ext[j][3];
        b->orbit += n * (((2261u + j * 2131u) * (solar_ext[j][2]+1u)) / 65u);
        a = (int32_t)(b->orbit >> 16);
        wobble = (a < 32768 ? a : 65535 - a) - 16384;
        hz = (int32_t)pitch[b->key];
        /* Second order expansion of 2^(cents/1200), rounded Q20. */
        hz += (hz >> 10) * (606 * b->cents + b->cents * b->cents * 7 / 40) / 1024;
        hz += ((hz >> 10) * ((wobble * drift) >> 12)) >> 7;
        delta = (hz >> 14) * drift;
        cut = 300 + light * light + ((wobble * light) >> 9);
        cut += ((int32_t)solar_ext[j][4]-64) * 90;
        if (cut < 80) cut = 80;
        pan = solar_ext[j][1] + (wobble >> 11);
        if (pan < 0) pan = 0;
        if (pan > 128) pan = 128;
        for (i = 0; i < n; ++i) {
            int32_t x, y, noise;
            if (b->on) {
                if (b->level < 32768) b->level += 2;
            } else if (b->level) b->level--;
            b->phase[0] += (uint32_t)(hz - delta);
            b->phase[1] += (uint32_t)(hz + delta);
            b->phase[2] += (uint32_t)hz / 2;
            b->phase[3] += (uint32_t)(hz + hz / 2 + delta / 3);
            solar_seed = solar_seed * 1664525u + 1013904223u;
            noise = (int32_t)(solar_seed >> 18) - 8192;
            b->air += (noise - b->air) >> 4;
            x = (int32_t)(b->phase[0] >> 18) + (int32_t)(b->phase[1] >> 18) - 16384;
            x += (((int32_t)(b->phase[2] >> 18) - 8192) * mass) >> 7;
            x += (((int32_t)(b->phase[3] >> 18) - 8192) * mass) >> 8;
            x += ((b->air * air >> 6) * (wobble + 16384)) >> 16;
            b->low += ((x - b->low) * cut) >> 15;
            y = (((b->low * b->level) >> 18) * gain) >> 7;
            left[i] += (y * (128 - pan)) >> 6;
            right[i] += (y * pan) >> 6;
            rev[i] += (y * space) >> 7;
        }
    }
}
