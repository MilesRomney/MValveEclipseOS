/* SPDX-License-Identifier: GPL-3.0-only */
static void solar_display(void)
{
    static const char *const names[] = {"C2","C#2","D2","D#2","E2","F2","F#2","G2","G#2","A2",
        "A#2","B2","C3","C#3","D3","D#3","E3","F3","F#3"};
    static const int8_t arc[] = {0,6,10,14,15,14,10,6,0,-6,-10,-14,-15,-14,-10,-6};
    uint32_t j, i, sel = solar_sel;
    int32_t h = (int32_t)graph_h(), y = h / 2;
    char num[12];
    cv_begin(240, graph_h(), T_BG);
    cv_text(8, 0, &AF_S, "SOLSTICE", T_ACCENT);
    fmt_int(num, solar[sel].cents);
    cv_text(151, 0, &AF_S, num, T_THEME);
    cv_text(183, 0, &AF_S, "CENTS", T_MID);
    for (j = 0; j < 4; j++) {
        int32_t x = 33 + 58 * (int32_t)j;
        uint16_t ink = j == sel ? T_ACCENT : T_MID;
        uint32_t pos = solar[j].orbit >> 28;
        for (i = 0; i < 16; i++)
            cv_rect(x + arc[i], y + arc[(i+4)%16]/2, 1, 1, ink);
        if (solar[j].on)
            cv_rect(x + arc[pos]-2, y + arc[(pos+4)%16]/2-2, 5, 5, T_ACCENT);
        cv_rect(x-2, y-2, 5, 5, ink);
        cv_text_in(x-25, h-20, 50, &AF_S, solar[j].on ? names[solar[j].key] : "--", ink, T_BG);
        if (j == sel) cv_rect(x-19, h-2, 39, 2, ink);
    }
    cv_blit(0, graph_y());
}
