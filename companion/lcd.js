// SPDX-License-Identifier: GPL-3.0-only
// Incremental RGB565 decoder. A packet may end anywhere, even within a run.
class EclipseLCD {
 constructor(){
  this.pixels=new Uint16Array(240*240)
  this.palette=new Uint16Array(64)
  this.reset()
 }
 reset(){
  this.pixels.fill(0)
  this.palette.fill(0)
  this.pending=[]
  this.next=null
  this.remaining=0
 }
 packet(data){
  const [seq,start]=data
  if(start===1)this.reset()
  else if(start!==0 || seq!==this.next)return false
  this.next=(seq+1)&127
  const b=this.pending.concat(data.slice(2))
  let i=0
  while(i<b.length){
   if(!this.remaining){
    if(b.length-i<5)break
    const hi=b[i+4]
    this.x=b[i]+((hi&1)<<7)
    this.y=b[i+1]+((hi&2)<<6)
    this.w=b[i+2]+((hi&4)<<5)
    const h=b[i+3]+((hi&8)<<4)
    if(hi>15 || !this.w || !h || this.x+this.w>240 || this.y+h>240)return false
    this.remaining=this.w*h
    this.col=0
    this.fresh=true
    i+=5
    continue
   }
   const token=b[i]
   let n=1
   if(token<64)this.color=this.palette[token]
   else if(token<68){
    if(b.length-i<3)break
    this.color=((token-64)<<14)|(b[i+1]<<7)|b[i+2]
    this.palette[Math.imul(this.color,2654435761)>>>26]=this.color
    i+=2
   }else{
    if(this.fresh)return false
    if(token===127){
     if(b.length-i<4)break
     n=b[i+1]+(b[i+2]<<7)+(b[i+3]<<14)-1
     i+=3
    }else n=token-67
   }
   if(n<1 || n>this.remaining)return false
   i++
   this.fresh=false
   this.remaining-=n
   while(n){
    const count=Math.min(n,this.w-this.col)
    const p=this.y*240+this.x+this.col
    this.pixels.fill(this.color,p,p+count)
    this.col+=count
    if(this.col===this.w){this.col=0;this.y++}
    n-=count
   }
  }
  this.pending=b.slice(i)
  return true
 }
 rgba(out){
  let i=0
  for(const c of this.pixels){
   const r=c>>11,g=(c>>5)&63,b=c&31
   out[i++]=(r<<3)|(r>>2)
   out[i++]=(g<<2)|(g>>4)
   out[i++]=(b<<3)|(b>>2)
   out[i++]=255
  }
 }
}
if(typeof module!=='undefined')module.exports=EclipseLCD
