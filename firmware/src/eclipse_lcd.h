/* SPDX-License-Identifier: GPL-3.0-only
 * Tap the SPI rectangles, including partial redraws. No separate framebuffer,
 * blocking USB writes or work in the audio interrupt. See companion/PROTOCOL.md.
 */
#define EC_FIFO 16384u
#define EC_POOL 12800u
#define EC_RECTS 160u
static uint8_t ec_fifo[EC_POOL] __attribute__((section(".pool")));
static uint8_t ec_spill[EC_FIFO-EC_POOL];
static inline uint8_t *mirror_byte(uint32_t pos)
{
    unsigned i=pos%EC_FIFO;
    return i<EC_POOL ? ec_fifo+i : ec_spill+(i-EC_POOL);
}
static struct {
    uint32_t r, w, renewed, next;
    uint8_t live, retry, start, seq, ping;
    uint16_t palette[64];
    struct { uint32_t sig; uint8_t x,y,w,h; } rect[EC_RECTS];
} mirror;
static void mirror_drain(void);

static void mirror_reset(void)
{
    mirror.w = mirror.r = mirror.next = mirror.retry = 0;
    mirror.start = 1;
    for (unsigned i=0;i<64;i++) mirror.palette[i] = 0;
    for (unsigned i=0;i<EC_RECTS;i++) mirror.rect[i].w = 0;
}

static void mirror_put(uint32_t b)
{
    if (mirror.w - mirror.r >= EC_FIFO) { mirror.retry=1; return; }
    *mirror_byte(mirror.w++) = b & 127;
}

static void mirror_run(uint16_t c, unsigned n)
{
    uint32_t k = (c * 2654435761u) >> 26;
    if (mirror.palette[k] == c) mirror_put(k);
    else {
        mirror.palette[k]=c;
        mirror_put(64+(c>>14)); mirror_put(c>>7); mirror_put(c);
    }
    if (n>60) {
        mirror_put(127); mirror_put(n); mirror_put(n>>7); mirror_put(n>>14);
    } else if (n>1) mirror_put(66+n);
}

/* Skip identical strips, but invalidate any earlier rectangle it paints over.
 * The DMA buffer holds the two RGB565 bytes in wire order. */
static void mirror_strip(unsigned x, unsigned y, unsigned w, unsigned h,
                         const uint16_t *px, uint16_t fill)
{
    uint32_t sig=2166136261u, count=w*h;
    if (px) {
        for (unsigned i=0;i<count;i++) sig=(sig ^ px[i])*16777619u;
    } else sig=fill;
    for (unsigned i=0;i<EC_RECTS;i++) {
        __typeof__(mirror.rect[0]) *p=&mirror.rect[i];
        if (!p->w || x>=p->x+p->w || p->x>=x+w || y>=p->y+p->h || p->y>=y+h) continue;
        if (p->x==x && p->y==y && p->w==w && p->h==h && p->sig==sig) return;
        p->w=0;
    }
    mirror.rect[mirror.next++ % EC_RECTS]=(__typeof__(mirror.rect[0])){sig,x,y,w,h};
    mirror_put(x); mirror_put(y); mirror_put(w); mirror_put(h);
    mirror_put((x>>7)|((y>>7)<<1)|((w>>7)<<2)|((h>>7)<<3));
    if (!px) { mirror_run(fill,count); return; }
    for (unsigned i=0;i<count && !mirror.retry;) {
        uint16_t c=px[i];
        unsigned j=i+1;
        while (j<count && px[j]==c) j++;
        mirror_run((uint16_t)((c>>8)|(c<<8)),j-i);
        i=j;
    }
}
static void mirror_draw(unsigned x, unsigned y, unsigned w, unsigned h,
                        const uint16_t *px, uint16_t fill)
{
    if (!mirror.live || mirror.retry || !w || !h || x+w>240 || y+h>240) return;
    while (h && !mirror.retry) {
        unsigned rows=px && h>12 ? 12 : h;
        mirror_drain();
        if (!mirror.live) return;
        mirror_strip(x,y,w,rows,px,fill);
        if (px) px+=w*rows;
        y+=rows; h-=rows;
    }
}
