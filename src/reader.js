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
    if (!student.naturalWidth || document.hidden || now-last < 100) return
    if (reduced && last > 0) return cancelAnimationFrame(frame)
    last = now
    const t = reduced ? 4 : (now-start)/1000
    const cat = Number(getComputedStyle(bed).getPropertyValue('--cat'))
    const compact = cat < 20
    const target = compact ? 5 : cat - 21
    const walk = Math.min(1,t/1.65)
    const hop = Math.min(1,Math.max(0,(t-1.65)/.66))
    const step = Math.round(Math.sin(t*11)*3)
    canvas.width = Number(getComputedStyle(bed).getPropertyValue('--w')) + 40
    canvas.height = 88
    pen.imageSmoothingEnabled = false
    const x = Math.round((target+20)*walk)
    const y = Math.round(65-hop*(compact ? 35 : 43)-12*Math.sin(hop*Math.PI))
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
    const glance = t%9>7
    rect(-1,17,21,2,'#32192e80')
    pen.drawImage(student,glance?19:0,0,19,18,0,0,19,18)
    const open = Math.min(1,(t-2.31)*2)
    const lift = Math.round(Math.sin(t*2)*.6)
    pen.translate(10,10+lift)
    rect(-1,-1,10,6,'#272337')
    rect(0,-1,8,5,tones[1])
    rect(0,-1,8,1,'#fff2c4')
    rect(4,0,1,4,tones[0])
    const turn = t%5
    if (turn<.7 || open<1) {
      const w = Math.round(4*(open<1?open:turn/.7))
      rect(w, -2,3,5,'#fff1c5')
    }
    rect(0,2,2,2,'#f0b195')
    if (glance) {
      rect(7,1,6,2,'#cf583b')
      rect(12,1,3,2,'#f0b195')
    }
  }
  paint(start)
  return () => {
    cancelAnimationFrame(frame)
    canvas.remove()
  }
}
