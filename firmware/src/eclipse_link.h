/* SPDX-License-Identifier: GPL-3.0-only
 * 7D 46 4C 6E. See companion/PROTOCOL.md. Panel masks have a dead-man timer.
 * A missed heartbeat releases remote keys without altering physical state. */
static void ec_pack(uint32_t v, unsigned bytes)
{
    while (bytes--) { ed_b(v); v >>= 7; }
}
static uint32_t ec_unpack(const uint8_t *p, unsigned bytes)
{
    uint32_t v = 0;
    while (bytes) v = (v << 7) | p[--bytes];
    return v;
}
static void eclipse_link(const uint8_t *a, uint32_t n)
{
    unsigned i;
    if (n == 8 && a[0] == 0) {
        uint32_t keys = ec_unpack(a+3,4), labels = ec_unpack(a+1,2), mask = 0;
        for (i = 0; i < NB; i++) if (labels & (1u << i)) mask |= 1u << panel.btn[i];
        fm1_irq_off();
        ec_last = fm1_ticks();
        ec_keys = keys & 0x7ffffffu;
        ec_buttons = mask;
        ec_monitor = a[7] == 1 ? 1 : 0;
        fm1_irq_on();
    } else if (n == 3 && a[0] == 1 && a[1] < NE) {
        uint32_t e = panel.enc[a[1]];
        fm1_irq_off();
        fm1_in.enc_steps[e] += ((int)a[2] - 64) * panel.dir[a[1]];
        fm1_irq_on();
    } else if (n == 3 && a[0] == 2 && a[1] < 4) {
        solar_knob[a[1]] = a[2];
    } else if (n == 5 && a[0] == 3 && a[1] < 4) {
        solar_bank *b = &solar[a[1]];
        uint32_t v = ec_unpack(a+3,2);
        switch (a[2]) {
        case 0: if (!solar_mode && v <= 1) b->on = (uint8_t)v; break;
        case 1: if (v < 19) b->key = (uint8_t)v; break;
        case 2: if (v <= 198) b->cents = (int8_t)((int)v-99); break;
        default: if (a[2] < 8 && v < 128) solar_ext[a[1]][a[2]-3] = (uint8_t)v;
        }
    } else if (n == 2 && a[0] == 4) eclipse_mode(a[1]);
    else if (n == 2 && a[0] == 5 && a[1] < 4) solar_sel = a[1];
    else if (n == 1 && a[0] == 6) solar_key(26);
    else if (n == 3 && a[0] == 7) {
        if (a[1] == 0 && a[2] < 4) song.g[G_RTYPE] = a[2];
        if (a[1] == 1) song.g[G_RSIZE] = a[2];
    } else if (n != 0) return;
    if (n && a[0] != 0) return; /* one reply per poll only */
    uint32_t buttons = 0, raw, notes;
    fm1_irq_off();
    raw = fm1_in.buttons | ec_hit_buttons;
    notes = fm1_in.notes | ec_hit_keys;
    ec_hit_keys = ec_hit_buttons = 0;
    fm1_irq_on();
    for (i=0;i<NB;i++) if (raw & (1u<<panel.btn[i])) buttons |= 1u<<i;
    ed_b(1); ed_b(solar_mode); ed_b(solar_launch); ed_b(solar_choice);
    ec_pack(song.g[G_BPM],2); ed_b(clamp((int)song.cpu_q8 * 100 / 256,0,127));
    ed_b(song.sel); ec_pack(buttons,2); ec_pack(notes,4);
    ed_b(clamp((int)song.master_q12 * 127 / MASTER_FULL,0,127)); ed_b(song.playing);
    ed_b(solar_home); ed_b(solar_sel);
    for (i=0;i<4;i++) ed_b(solar_knob[i]);
    for (i=0;i<4;i++) {
        solar_bank *b = &solar[i];
        ed_b(b->on); ed_b(b->key); ec_pack(b->cents+99,2);
        for (unsigned j=0;j<5;j++) ed_b(solar_ext[i][j]);
        ed_b(b->orbit >> 25);
    }
    ed_b(song.g[G_RTYPE]); ed_b(song.g[G_RSIZE]);
    ed_str(solar_launch ? "ECLIPSE" : ui.menu ? "MENU" : ui.home ? "HOME" : cur_page()->title,20);
    ed_str(ENGINES[TSEL->eng_req % NENGINES]->name,16);
    ed_send();
}
