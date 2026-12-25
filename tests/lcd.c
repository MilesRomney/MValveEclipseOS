/* SPDX-License-Identifier: GPL-3.0-only */
#include <stdint.h>
#include <assert.h>
#include <stdio.h>
#define SOLSTICE 1
#define UI_TEST_NO_MAIN
#define EC_LCD_TEST
#define __attribute__(x)
#include "eclipse_lcd.h"
#include "ui_test.c"

static uint32_t so_w,so_r;
static int ota_wire_send(const uint8_t *p, unsigned n)
{
    assert(n<=96 && p[0]==240 && p[4]==111 && p[n-1]==247);
    for (unsigned i=1;i<n-1;i++) assert(p[i]<128);
    fwrite(p,1,n,stdout);
    return 0;
}
#include "eclipse_stream.h"

static void capture(const char *name,int force)
{
    so_w=1; /* Simulate a busy bus for the whole draw. */
    if (force) mirror_request(2);
    mirror_before_frame();
    frame();
    fprintf(stderr,"%s: %u bytes\n",name,mirror.w-mirror.r);
    assert(!mirror.retry);
    so_w=0;
    while (mirror.w!=mirror.r || mirror.ping) mirror_drain();
    putchar(255);
    fwrite(host_screen,1,sizeof host_screen,stdout);
}
int main(void)
{
    ui_power_on();
    usb.config=1;
    go_home();
    capture("SOLSTICE",1);
    solar[1].on=1;
    solar[1].key=8;
    capture("note",0);
    capture("stationary",0);
    ui.menu=1;
    for (unsigned i=0;i<MI_COUNT;i++) {
        ui.menu_sel=i;
        capture("menu",1);
    }
    solar_launch=1;
    capture("launcher",1);
    solar_choice=2; ui.force=1;
    capture("selection",0);
    ui.menu=solar_launch=0;
    eclipse_mode(1);
    capture("DIRGE",1);
    eclipse_mode(2);
    capture("FELUCCA",1);
    fm1_ms+=2500;
    mirror_drain();
    assert(!mirror.live);
    return 0;
}
