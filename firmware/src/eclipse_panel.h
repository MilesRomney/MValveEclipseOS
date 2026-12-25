/* SPDX-License-Identifier: GPL-3.0-only
 * Only foreground code changes instruments. The audio ISR owns voice envelopes.
 * Use the existing engine loader so replacing the selected sound has undo. */
static void eclipse_mode(uint32_t mode)
{
    if (mode > 2 || ui.confirm || ui.layer || name_on() || ui.uboot) return;
    if (ui.menu) menu_close();
    if (mode != 0 && mode != solar_mode) {
        solar_key(26);
        set_engine(mode == 1 ? ENGI_DRONE : TRK_DEF[0][0]);
    }
    solar_mode = (uint8_t)mode;
    solar_launch = 0;
    go_home();
}

static int eclipse_input(uint32_t home, uint32_t pressed, uint32_t now)
{
    if (!solar_launch && ui.home_t0 && (ui.home_t0 & 2u) &&
        now - (ui.home_t0 & ~3u) >= 3000000u * FM1_TICKS_PER_US &&
        !ui.confirm && !ui.layer && !name_on() && !ui.uboot &&
        (fm1_in.buttons == (1u << panel.btn[B_HOME]))) {
        if (ui.menu) menu_close();
        solar_launch = 1;
        solar_choice = solar_mode;
        solar_home = 0;
        ui.force = 1;
    }
    if (!solar_launch) return 0;
    int32_t move = panel_enc(EN_SELECT);
    for (unsigned k = 1; k < NE; k++) (void)panel_enc(k);
    if (move) {
        solar_choice = (uint8_t)((solar_choice + 3 + move % 3) % 3);
        ui.force = 1;
    }
    if (home == BT_TAP) {
        solar_launch = 0;
        go_home();
    } else if (pressed & (1u << panel.btn[B_PLAY])) eclipse_mode(solar_choice);
    return 1;
}
