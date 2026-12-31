import sprite from '../assets/art/student.png'

const student = new Image()
student.src = sprite

// The bed's local coordinates put the mattress at zero and the floor at 48.
export function reader(bed, tones, reduced) {
  const canvas = document.createElement('canvas')
  canvas.className = 'reading-student'
  canvas.setAttribute('aria-hidden', 'true')
  bed.append(canvas)
  const pen = canvas.getContext('2d')
  let frame, last = -1
  const start = performance.now()
  function paint(now) {
    frame = requestAnimationFrame(paint)
    if (!student.naturalWidth || document.hidden || now-last < 60) return
    if (reduced && last > 0) return cancelAnimationFrame(frame)
    last = now
    const t = reduced ? 4 : (now-start)/1000
    const cat = Number(getComputedStyle(bed).getPropertyValue('--cat'))
    const width = Number(getComputedStyle(bed).getPropertyValue('--w'))
    const compact = width === 60
    const target = cat - 21
    const walk = Math.min(1,t/1.65)
    const hop = Math.min(1,Math.max(0,(t-1.65)/.66))
    const step = Math.round(Math.sin(t*11)*3)
    canvas.width = width + 40
    canvas.height = 88
    pen.imageSmoothingEnabled = false
    const x = Math.round((target+20)*walk)
    const y = Math.round(65-hop*(compact ? 26 : 43)-12*Math.sin(hop*Math.PI))
    pen.translate(x,y)
    const rect = (x,y,w,h,color) => {
      pen.fillStyle = color
      pen.fillRect(x,y,w,h)
    }
    if (hop<1) {
      for (const d of [-1,1]) {
        const foot = 6+d*step
        rect(foot,11,4,7,'#262238')
        rect(foot,17,6,2,'#493445')
        rect(foot,18,6,1,'#efc593')
      }
      pen.drawImage(student,0,0,11,13,2,Math.abs(step)>1?0:-1,11,13)
      return
    }
    const elapsed = t - 2.31
    const cycle = elapsed % 5.4
    const glance = !reduced && elapsed % 10.8 > 8.2 && elapsed % 10.8 < 9.6
    const [shade, cover, accent, paper] = tones
    const skin = '#f0b195'
    rect(-1,17,21,2,'#32192e80')
    // Keep the legs and jacket but exclude the book baked into the sprite.
    pen.drawImage(student,0,13,19,5,0,13,19,5)
    pen.drawImage(student,0,7,11,6,0,7,11,6)
    pen.drawImage(student,glance ? 0 : 19,0,11,8,0,0,11,8)

    // Open into the near hand, then lower the book to glance at the cat.
    const open = Math.min(1,elapsed/.65)
    const left = 14 - Math.round(4*Math.sin(open*Math.PI/2))
    pen.translate(0,glance ? 1 : 0)
    for (let x = left; x <= 19; x++) {
      const top = Math.abs(x-14) < 2 ? 9 : 8
      rect(x,top,1,5,shade)
      rect(x,top,1,1,paper)
      if (x !== 14) rect(x,top+1,1,3,cover)
    }
    rect(16,10,2,1,accent)
    rect(19,10,1,2,skin)

    // A manga leaf turns left to right around the fixed gutter.
    let hand = left
    let handY = 11
    if (cycle >= 4.2) {
      const angle = Math.PI * (cycle-4.2)/1.2
      const rise = Math.sin(angle)
      for (let i = 1; i <= 8; i++) {
        const r = i/8
        const x = 14 - Math.round(4*r*Math.cos(angle))
        const y = 9 - Math.round((r >= .5 ? 1 : 0) + 4*r*rise)
        rect(x,y,1,1+Math.round(2*rise),'#e1be91')
        rect(x,y,1,1,paper)
      }
      hand += Math.round(3*rise)
      handY -= Math.round(2*rise)
    }
    for (let x = 9; x < hand; x++) {
      rect(x,11-Math.round((11-handY)*(x-9)/(hand-9)),1,2,'#ac4a2d')
    }
    rect(hand,handY,2,2,skin)
    if (glance && !compact) {
      rect(18,11,4,2,'#cf583b')
      rect(22,11,2,2,skin)
    }
  }
  paint(start)
  return () => {
    cancelAnimationFrame(frame)
    canvas.remove()
  }
}
