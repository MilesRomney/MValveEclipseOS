/* SPDX-License-Identifier: GPL-3.0-only */
#define SOLSTICE 1
#define UI_TEST_NO_MAIN
#include "ui_test.c"
#include <assert.h>
int main(void) {
    ui_power_on();
    go_home();
    frame();
    assert(solar_home);
    hold(B_HOME);
    assert(ui.menu && !solar_launch);
    press(B_HOME);
    btn_down(B_HOME); frames(2900);
    assert(!solar_launch);
    frames(180); btn_up(B_HOME); frame();
    assert(solar_launch && !solar_home);
    turn(EN_SELECT,1); press(B_PLAY);
    assert(!solar_launch && solar_mode == 1 && TSEL->eng_req == ENGI_DRONE);
    btn_down(B_HOME); frames(3100); btn_up(B_HOME); frame();
    turn(EN_SELECT,1); press(B_PLAY);
    assert(solar_mode == 2 && TSEL->eng_req == TRK_DEF[0][0]);
    btn_down(B_HOME); frames(3100); btn_up(B_HOME); frame();
    press(B_HOME);
    assert(!solar_launch && solar_mode == 2);
    eclipse_mode(0); frame();
    assert(solar_home);
    puts("PASS: menu, 3s launcher, SELECT, modes and cancel");
}
