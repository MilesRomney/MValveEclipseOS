/* SPDX-License-Identifier: GPL-3.0-only */
#include <assert.h>
#define SOLSTICE 1
#define main original_host_main
#include "hostsim.c"
#undef main

static int32_t output[2 * CTL];
static void press(uint32_t key)
{
    fm1_in.notes = 1u << key;
    mix_block(output, CTL);
    fm1_in.notes = 0;
    mix_block(output, CTL);
}

int main(void)
{
    host_tracks_init();
    song.g[G_RTYPE] = 3;
    song.g[G_RSIZE] = 110;
    solar_home = 1;
    mix_block(output, CTL);
    for (unsigned i = 0; i < 2 * CTL; i++) assert(!output[i]);
    for (unsigned j = 0; j < 4; j++) {
        press(j);
        assert(solar_sel == j);
        press(7 + j * 6);
        assert(solar[j].on && solar[j].key == j * 6);
        press(7 + j * 6);
        assert(!solar[j].on);
        press(7 + j * 6);
        for (int i = 0; i < 110; i++) press(j & 1 ? 5 : 6);
        assert(solar[j].cents == (j & 1 ? -99 : 99));
        solar_turn(j, 150);
        assert(solar_knob[j] == 127);
    }
    int peak = 0, stereo = 0;
    double energy = 0;
    clock_t start = clock();
    for (int f = 0; f < 45 * FS; f += CTL) {
        mix_block(output, CTL);
        for (unsigned i = 0; i < 2 * CTL; i++) {
            int v = output[i];
            assert(v > -32767 && v < 32767);
            if (abs(v) > peak) peak = abs(v);
            energy += (double)v * v;
            stereo |= v != output[i ^ 1];
        }
    }
    assert(stereo && peak > 500);
    printf("45s stereo stress: peak %d, RMS %.1f, host CPU %.3fs\n",
           peak, sqrt(energy / (90 * FS)), (double)(clock()-start)/CLOCKS_PER_SEC);
    press(4);
    assert(!solar[3].on && solar[0].on);
    press(26);
    for (int f = 0; f < FS; f += CTL) mix_block(output, CTL);
    for (int j = 0; j < 4; ++j) assert(!solar[j].level && !solar[j].on);
    puts("PASS: silence, routing, latch, pitch bounds, stereo, release");
    return 0;
}
