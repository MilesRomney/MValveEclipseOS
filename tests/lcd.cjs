// SPDX-License-Identifier: GPL-3.0-only
const assert=require('node:assert/strict')
const EclipseLCD=require('../companion/lcd.js')
const lcd=new EclipseLCD()
const b=require('node:fs').readFileSync('build/lcd-test.bin')
let frames=0,packets=0,i=0
while(i<b.length){
 if(b[i]===255){
  i++
  assert.equal(lcd.remaining,0)
  assert.equal(lcd.pending.length,0)
  for(let p=0;p<240*240;p++){
   assert.equal(lcd.pixels[p],b.readUInt16BE(i),'frame '+frames+', pixel '+p)
   i+=2
  }
  frames++
  continue
 }
 assert.equal(b[i],240)
 const end=b.indexOf(247,i)
 assert.ok(end>i)
 assert.ok(lcd.packet([...b.subarray(i+5,end)]))
 i=end+1
 packets++
}
assert.ok(frames>=8)
assert.equal(lcd.packet([(lcd.next+1)&127,0]),false)
assert.equal(lcd.packet([0,1,0,0,0,0,0]),false)
assert.equal(lcd.packet([0,1,0,0,1,1,0,0]),true)
assert.equal(lcd.pixels[0],0)
const colors=new Uint8ClampedArray(12)
lcd.pixels.set([0xf800,0x07e0,0x001f])
lcd.rgba(colors)
assert.deepEqual([...colors],[255,0,0,255,0,255,0,255,0,0,255,255])
console.log('PASS: '+packets+' packets, '+frames+' full 240×240 displays, packet loss and RGB565')
