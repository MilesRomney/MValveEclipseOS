// SPDX-License-Identifier: GPL-3.0-only
// AppKit gives precise trackpad distances in points and discrete mouse ticks in lines.
// Retain fractional motion per control, never across a pause or direction change.
function wheelSteps(index) {
  let remainder=0, last=-Infinity
  return (delta, precise, now)=>{
    if (!Number.isFinite(delta) || !delta) return 0
    if (now-last>200 || remainder*delta<0) remainder=0
    last=now
    const selector=index>=0 && index<3
    if (!precise) {
      remainder=0
      return Math.sign(delta)
    }
    remainder+=delta/(selector?24:8)
    const whole=Math.trunc(remainder)
    remainder-=whole
    const limit=selector?1:5
    return Math.max(-limit,Math.min(limit,whole)) || 0
  }
}

// Several wheel events may arrive before the next USB reply. Keep the target
// until the synth acknowledges it, or yield to the physical knob after a timeout.
function dialTarget(){
  let value,expires=0
  return {
    read(actual,now){
      if(now>=expires || value===actual) expires=0
      return expires ? value : actual
    },
    write(next,now){
      value=Math.max(0,Math.min(127,next))
      expires=now+250
      return value
    }
  }
}
if(typeof module!=='undefined')module.exports={wheelSteps,dialTarget}
