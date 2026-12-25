/* SPDX-License-Identifier: GPL-3.0-only */
/* Run in the main loop only. Leave space for panel telemetry in the USB queue. */
static void mirror_drain(void)
{
    static uint8_t msg[96]={240,125,70,76,111};
    if (!mirror.live) return;
    if (fm1_ms-mirror.renewed>2400u) { mirror.live=0; return; }
    if (mirror.retry || so_w!=so_r || !usb.config) return;
    uint32_t n=mirror.w-mirror.r;
    if (!n && !mirror.ping) return;
    if (n>sizeof(msg)-8) n=sizeof(msg)-8;
    msg[5]=mirror.seq++ & 127;
    msg[6]=mirror.start;
    for (unsigned i=0;i<n;i++) msg[7+i]=*mirror_byte(mirror.r++);
    msg[7+n]=247;
    mirror.start=mirror.ping=0;
    if (ota_wire_send(msg,n+8)<0) mirror.retry=1;
    if (mirror.r==mirror.w) mirror.r=mirror.w=0;
}

static void mirror_request(unsigned op)
{
    if (op!=1 && op!=2) return;
    if (!mirror.live || op==2) mirror.retry=1;
    mirror.renewed=fm1_ms;
    mirror.live=mirror.ping=1;
}

static void mirror_before_frame(void)
{
    if (!mirror.live || !mirror.retry) return;
    mirror_reset();
    mirror.ping=0;
    ui.force=1;
}
