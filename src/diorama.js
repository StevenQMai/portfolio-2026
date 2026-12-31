// A 160 by 170 print. Fill integer scan lines even along diagonals so
// the tiny illustrations keep the same hard edges as the room sprites.
const { sin, cos, round, floor, abs, max, min, sqrt } = Math
const seed = i => (sin(i * 123.45) * 3829.2 % 1 + 1) % 1
const ink = '#282038', cream = '#fff2c9', gold = '#ffbd65', red = '#ba4442'

export function illustrate(canvas, scene, dark, time = 0, action = -100, pointer = 80) {
  const c = canvas.getContext('2d')
  c.clearRect(0,0,canvas.width,canvas.height)
  const t = time, age = t - action
  const night = (sun, moon) => dark ? moon : sun
  function r(x,y,w,h,color) {
    c.fillStyle = color
    c.fillRect(round(x),round(y),round(w),round(h))
  }
  function line(x,y,u,v,color,size = 1) {
    const n = max(abs(u-x),abs(v-y),1)
    for (let i = 0; i <= n; i++) r(x+(u-x)*i/n,y+(v-y)*i/n,size,size,color)
  }
  function oval(x,y,w,h,color) {
    for(let i=-h; i<=h; i++) {
      const half = round(w * sqrt(1-(i/(h+.3))**2))
      r(x-half,y+i,2*half+1,1,color)
    }
  }
  function ring(x,y,a,b,color) {
    for(let i=0;i<100;i++) r(x+a*cos(i*.063),y+b*sin(i*.063),1,1,color)
  }
  function triangle(x,y,u,v,a,b,color) {
    const points = [[x,y],[u,v],[a,b]].sort((p,q)=>p[1]-q[1])
    const [top,mid,low] = points
    for(let j=top[1]; j<=low[1]; j++){
      const at = (p,q) => round(p[0]+(q[0]-p[0])*(j-p[1])/(q[1]-p[1]||1))
      const l = at(top,low), h = j<mid[1]?at(top,mid):at(mid,low)
      r(min(l,h),j,abs(h-l)+1,1,color)
    }
  }
  function star(x,y,col=cream) {
    r(x-1,y,3,1,col)
    r(x,y-1,1,3,col)
  }
  function bands(y,h,palette) {
    palette.forEach((color,i)=>{
      const top = y+floor(h*i/palette.length)
      r(0,top,160,y+h-top,color)
      if(i) for(let x=0;x<160;x+=2) r(x,top-1,1,1,color)
    })
  }
  function sky(palette,low,moonX) {
    bands(0,low,dark?['#18203f','#26325c','#384777','#595d91','#926e91','#d88988']:palette)
    if(dark) for(let i=0;i<65;i++){
      const x=seed(i)*160,y=seed(i+91)*low
      if(sin(t+i)>.96) star(x,y)
      else r(x,y,1,1,'#f4eaca9c')
    }
    oval(moonX,28,11,11,'#fbe9bc1c')
    oval(moonX,28,8,8,night('#fff6be','#fff2cb'))
    if(dark) oval(moonX-3,25,7,7,'#2c3961')
    const cloudSeed={coast:8,gym:3,crystal:41,city:29,fire:57}[scene]
    for(let i=0;i<7;i++) {
      const x=(seed(i+cloudSeed)*230+t*(i%3+1)*.48)%230-48, y=12+i*8
      const col=night('#fff2d9','#827da3')
      for(let j=0;j<6;j++){
        const h=2+floor(seed(i+j)*8)
        oval(x+j*5,y-h,6,h,col)
      }
      r(x-7,y-2,38,3,night('#f6d5c2','#5e5b86'))
      r(x+33,y,7,1,col)
    }
  }
  function ridge(y,amp,col,phase) {
    for(let x=0;x<160;x++){
      const a=x+phase
      const top=y-abs(sin(a*.047)+.3*sin(a*.13)+.17*cos(a*.37))*amp-seed(a)*2
      r(x,top,1,170-top,col)
    }
  }
  function sea(y,h) {
    bands(y,h,dark?['#3f5681','#34507b','#26466a','#193c58']:['#398ab1','#39b1c2','#51cfc8','#88e0cd'])
    for(let i=1;i<=145;i++){
      const x=seed(i)*160+sin(t+i)*2, z=seed(i+1)*h
      const bright=sin(i*5+t*2)
      r(x,y+z,2+seed(i+2)*6,1,bright>.43?'#fff5caac':'#25356144')
      if(bright>.986) star(x,y+z)
    }
  }
  function ball(x,y) {
    oval(x,y,6,6,ink)
    oval(x,y,5,5,'#cf542e')
    oval(x-1,y-2,4,2,'#f38a42')
    line(x-4,y-3,x+4,y+3,'#662935')
    line(x-3,y+4,x+3,y-4,'#662935')
    r(x-4,y,2,2,'#662935')
    r(x+3,y-1,2,2,'#662935')
  }
  function hoop(x,y,sway) {
    r(x-17,y-19,35,24,ink)
    r(x-15,y-17,31,20,night('#f5d9ab','#b4b4bb'))
    r(x-7,y-9,15,11,red)
    r(x-6,y-8,13,9,night('#f5d9ab','#b4b4bb'))
    for(let i=-8;i<=8;i+=4){
      line(x+i,y,x+i*.67+sway,y+12,cream)
      if(i<8) line(x+i,y+1,x+(i+4)*.67+sway,y+12,'#e0d4c0')
    }
    r(x-9,y,19,2,'#e05632')
    r(x-5+sway,y+12,11,1,cream)
  }
  if(scene==='coast') {
    sky(['#539ad6','#68b7e1','#86d7ee','#b8eced','#ffebce'],72,106)
    ridge(74,11,night('#6197aa','#425579'),7)
    ridge(77,8,night('#367e7e','#273e62'),40)
    sea(73,58)
    for(let i=0;i<4;i++){
      const x=160-(t*5+i*17)%133,y=37+sin(t+i)*3+i*4
      for(const d of [-1,1]) line(x,y,x+d*3,y-1-sin(t*3+i),ink)
    }
    for(let i=0;i<7;i++) {
      const p=(i*4+t*6)%26
      ring(129+sin(t+i)*4,112-p,1+i%2,1+i%2,'#e0fff6ad')
    }
    if(age<6) {
      const x=73+age*11,y=93+sin(age*5)*2
      triangle(x-9,y,x+10,y,x,y+6,cream)
      triangle(x-4,y,x+5,y,x,y-7,'#fff8db')
      r(x-1,y-10,1,9,ink)
      r(x,y-10,5,3,red)
    }
    // Weathered siding and scalloped awning
    r(0,42,46,87,'#523444')
    for(let i=0;i<10;i++) r(i*5-4,48,4,74,night('#be7b56','#67506a'))
    r(5,67,32,42,ink)
    r(7,69,28,38,night('#305365','#bd694d'))
    for(let i=0;i<4;i++) r(8+i*7,71,5,12,night('#7695a0','#ffce77'))
    r(3,107,37,3,ink)
    r(0,29,52,18,ink)
    r(0,31,50,14,'#1c6274')
    c.font='bold 10px monospace'
    c.fillStyle=cream
    c.fillText('DIVE',11,41)
    for(let x=-6;x<58;x+=8) {
      const shade=x%16===2?night(cream,'#c3b2a2'):night('#248ba1','#24526c')
      for(let j=0;j<12;j++) r(x-j*.5,47+j,8,1,shade)
      oval(x-3,59,4,3,shade)
    }
    r(0,124,160,46,night('#b16949','#604055'))
    for(let j=0;j<6;j++){
      r(0,124+j*9,160,1,ink)
      r(0,125+j*9,160,1,'#ffd68c77')
      for(let i=0;i<8;i++) r(seed(j*10+i)*160,127+j*9+i%4,6,1,'#27182d52')
    }
    for(let x=47;x<165;x+=27) r(x,100,4,28,'#613947')
    r(42,101,118,4,'#814841')
    r(42,101,118,1,gold)
    for(let i=0;i<18;i++){
      const x=80+sin(t*2+i*.15)*i*.13
      r(x,101+i,19,1,i>13&&i<16?'#ce5642':cream)
      r(x+12,101+i,3,1,'#d2b592')
    }
    for(const x of [9,19]) {
      r(x,111,7,23,ink)
      r(x+1,112,4,19,'#7aaeb9')
      r(x+2,108,3,4,ink)
      r(x,121,7,4,'#313449')
    }
    for(const x of [39,69]){
      ring(x,132,12,12,ink)
      ring(x,132,10,10,cream)
      line(x,132,x-5,110,ink,2)
    }
    line(39,132,61,116,red,2)
    line(39,132,54,132,red,2)
    line(54,132,63,116,red,2)
    line(35,116,63,116,red,2)
    r(29,109,10,3,ink)
    r(62,109,9,2,ink)
    for(const x of [78,87]){
      oval(x,151,3,7,'#1e4854')
      line(x-2,151,x,147,cream)
      line(x+2,151,x,147,cream)
    }
    r(130,137,7,34,ink)
    oval(135,136,30,9,'#663949')
    oval(135,132,30,9,'#d18a5d')
    for(const x of [118,137]){
      r(x,116,11,17,'#fcf5dab5')
      r(x+1,119,8,12,'#efa438')
      r(x+1,116,9,4,cream)
      r(x+2,120,1,9,cream)
      ring(x+11,125,3,4,cream)
    }
  } else if(scene==='gym') {
    const wood=night('#984c40','#453048')
    r(0,0,160,170,wood)
    sky(['#ea8b64','#ffb975','#ffcc81','#ffe1a2'],79,92)
    r(0,53,160,25,night('#bd7465','#4b4161'))
    for(let x=0;x<160;x+=9) r(x,57,6,9,night('#81536a',gold))
    for(let x=-4;x<161;x+=32) {
      r(x,0,6,79,ink)
      r(x+6,0,2,79,wood)
      const swing=sin(t+x)*3
      for(let y=10;y<72;y++) r(x+6+swing*y/70,y,6,1,night('#ffe4bb','#998499'))
    }
    for(const y of [0,34,69]) r(0,y,160,5,ink)
    r(0,0,160,12,wood)
    for(let x=0;x<160;x+=6) r(x,75,1,33,'#2b1e3966')
    r(0,104,160,5,ink)
    bands(109,61,dark?['#946354','#744750','#513347']:['#ffc173','#e59551','#c36a41'])
    for(let x=-200;x<320;x+=30) line(80+(x-80)*.26,109,x,169,'#68203969')
    for(const y of [114,123,138,160]) r(0,y,160,1,'#53273975')
    for(let x=32;x<190;x+=32){
      triangle(x,39,x-90,142,x-36,142,'#fff6c627')
      r(x-74,141,38,1+sin(t+x),gold)
    }
    ring(94,151,70,19,cream)
    line(0,134,160,134,cream,2)
    r(111,0,4,52,ink)
    r(125,0,4,52,ink)
    hoop(119,62,age>1&&age<2?sin(age*20)*2:0)
    r(0,103,56,9,ink)
    r(0,103,54,3,gold)
    for(const x of [5,46]) r(x,112,4,14,ink)
    r(8,87,26,28,'#812337')
    r(10,86,22,26,'#d93730')
    r(13,85,11,4,wood)
    r(16,93,2,10,cream)
    ring(24,98,3,5,cream)
    r(39,92,6,11,'#6ea9be')
    r(40,90,4,2,cream)
    r(0,97,7,16,cream)
    for(const x of [11,28]) {
      r(x,120,8,8,ink)
      r(x+5,124,10,5,ink)
      r(x,128,16,2,cream)
      r(x+4,122,4,1,red)
    }
    for(let i=0;i<46;i++) r(seed(i)*160+sin(t+i)*4,(seed(i+4)*112+t*2)%112,1,1,cream)
    const p=min(1,age), fall=max(0,age-1)
    const rebound=max(0,1-(fall-.4)/1.8)
    const height=age<1 ? 84*p+46*4*p*(1-p)
      : fall<.4 ? 84-100*fall-275*fall**2
        : action>=0 ? abs(sin((fall-.4)*8))*30*rebound**2 : abs(sin(t*5))*max(0,22-t*6)
    const bx=78+41*p*min(1,rebound)
    oval(bx,153,10,2,'#591e3666')
    ball(bx,146-height)
  } else if(scene==='crystal') {
    sky(['#91cad9','#b5e4df','#f1ede0','#f9dacd'],78,43)
    sea(77,40)
    r(86,56,42,28,night('#fffced','#b0b8df'))
    for(let x=89;x<125;x+=6) r(x,60,3,24,'#59579d')
    r(84,54,45,3,cream)
    r(100,45,7,10,cream)
    ridge(104,14,night('#7ac8aa','#316281'),20)
    ridge(126,16,night('#4fa998','#214562'),65)
    for(let i=0;i<1200;i++){
      const x=seed(i)*160,y=96+seed(i+21)*74
      line(x,y,x+2*sin(x*.09+t*2+y*.16),y-seed(i+2)*5,night('#b6e5af','#719caa'))
    }
    function gem(x,y,h,w) {
      const peak=x+round(w*.45), mid=y-round(h*.72)
      triangle(x-w,mid,peak,y-h,x+w,mid,'#e3fff8')
      triangle(x-w,mid,x+w,mid,x,y,'#67cfcb')
      triangle(x-w,mid,x-w+4,y,x,y,'#489ea9')
      triangle(x,y,x+w-3,y,x+w,mid,'#4271a5')
      triangle(x,mid,peak,y-h,x+w,mid,'#8ae1dc')
      triangle(x,mid,x,y,x+w,mid,'#7b83ca96')
      line(x-w,mid,peak,y-h,cream)
      line(x,mid,x,y,'#affff2')
      const k=sin(t*.7+pointer/45+x)+ (age<2?1:0)
      for(let i=0;i<4;i++) line(x-w+2,mid+14+k*9+i,x+w-2,mid+k*9+i,['#ffabde','#ffedb3','#b6fff0','#cea4ff'][i])
      star(peak,y-h)
    }
    gem(17,146,64,13)
    gem(40,156,102,19)
    gem(60,157,48,10)
    gem(144,166,71,18)
    for(let i=0;i<30;i++){
      const x=seed(i)*158,y=seed(i+2)*156+4*sin(t+i)
      if(sin(t*1.8+i)>.72) star(x,y)
      else r(x,y,1,1,cream)
      if(i%3===0) triangle(round(x),164-i,round(x)+4,166-i,round(x)+7,161-i,'#affbed')
    }
  } else if(scene==='city') {
    sky(['#727ba2','#cc8b88','#ed9866','#ffca79'],92,46)
    for(let i=0;i<10;i++){
      const y=43+round(seed(i)*32)
      r(i*17,y,17,96-y,night('#714961','#333052'))
      r(i*17,y,2,96-y,ink)
      for(let j=0;j<6;j++) r(i*17+4+j%2*7,y+4+floor(j/2)*7,4,4,sin(t*.25+i*j)>.2?gold:ink)
    }
    for(let i=0;i<3;i++) for(let x=0;x<160;x++) r(x,12+i*4+sin(x*.024)*11,1,1,ink)
    r(29,0,3,90,ink)
    r(22,16,18,2,ink)
    const train=age<5?170-age*67:180-(t*21)%560
    for(let j=0;j<3;j++){
      const x=train+j*46
      r(x,75,44,12,'#c7b6ae')
      r(x,83,44,2,red)
      for(let k=0;k<5;k++) r(x+3+k*8,77,6,4,gold)
    }
    r(0,87,160,26,night('#805962','#3c3955'))
    r(0,87,160,4,ink)
    for(let x=0;x<160;x+=13) r(x,91,3,22,night('#64485b','#302941'))
    for(let i=-40;i<200;i+=8){
      line(i,85,i+28,113,'#201a36ab')
      line(i,85,i-28,113,'#201a36ab')
    }
    r(0,84,160,2,ink)
    bands(113,57,dark?['#504159','#3b3149','#272239']:['#b07565','#885460','#523b55'])
    ring(64,142,75,18,'#ecc598')
    r(45,64,4,62,ink)
    hoop(47,73,0)
    r(139,28,3,92,ink)
    r(121,28,18,3,ink)
    oval(123,32,12,9,'#ffc07630')
    if(sin(t*4)<.98) r(118,31,11,3,cream)
    r(128,80,29,48,ink)
    r(130,82,25,43,red)
    r(132,84,21,21,cream)
    for(let i=0;i<12;i++) r(133+i%4*5,86+floor(i/4)*6,3,4,[red,'#396284',gold][i%3])
    r(135,117,14,4,ink)
    for(let i=0;i<17;i++) r(124+seed(i)*15+sin(i+t)*2,131+i,seed(i+4)*18,1,i%2?'#f0ad7599':'#b0909999')
    // Low, cambered sports chair
    oval(70,151,31,4,'#24193099')
    line(49,130,86,146,ink,4)
    line(51,118,57,135,ink,4)
    r(53,126,26,6,ink)
    line(78,126,89,145,'#dad1b8',2)
    r(84,144,10,3,ink)
    for(const x of [57,73]){
      for(let i=0;i<10;i++)line(x,137,x+10*cos(i*.63),137+14*sin(i*.63),'#b7a6a1')
      ring(x,137,11,15,ink)
      ring(x,137,10,14,cream)
      oval(x,137,2,2,ink)
    }
    ring(89,149,3,3,ink)
    ball(104,146)
    for(let i=0;i<16;i++) r((seed(i)*160+t*5)%160,(seed(i+4)*170+t*7)%170,3,1,gold)
  } else {
    sky(['#45435e','#5d5367','#917076','#c4745d'],89,112)
    ridge(101,28,'#413858',20)
    for(let i=0;i<5;i++){
      const x=16+i*6,y=54+round(sin(i*2)*9)
      r(x,y,6,41,ink)
      triangle(x-1,y,x+3,y-9,x+6,y,ink)
      r(x+2,y+4,1,3,gold)
    }
    ridge(112,27,'#24233b',4)
    ridge(130,18,'#15192d',64)
    const shooting=t%11
    if(shooting<1) line(134-shooting*80,6+shooting*33,145-shooting*80,1+shooting*33,cream)
    for(let i=0;i<24;i++){
      const x=i*8-12,y=90+floor(seed(i)*29)
      for(let h=0;h<3;h++)triangle(x,y+h*7,x-6-h*2,y+16+h*7,x+6+h*2,y+16+h*7,'#141727')
    }
    oval(84,149,71,17,'#442634')
    oval(87,146,39,10,'#864034')
    oval(32,135,23,13,'#514052')
    for(let i=0;i<21;i++){
      const x=20+sin(i*.13+t)*i*.12
      r(x,122+i,30-i*.3,1,i%8<3?'#421e36':'#72273a')
    }
    line(56,79,43,142,ink,10)
    line(57,82,45,140,'#6d6576',7)
    line(63,82,51,140,'#ffd68b',2)
    line(63,65,59,82,ink,4)
    line(51,75,71,80,ink,4)
    line(51,75,71,80,gold)
    const flare=age<2?9*(1-age/2):max(0,5-abs(pointer-89)*.2)
    oval(89,131,28+round(flare),26,'#ff763023')
    for(let j=0;j<3;j++)for(let i=0;i<7;i++){
      const x=75+i*4+j*2,y=round(120+j*7+sin(t*7+i)*6-flare)
      triangle(x,146,x+5,y,x+9,146,['#d34a29','#ff9037','#ffe483'][j])
    }
    for(let i=0;i<21;i++) r(90+sin(i+t)*15,140-(seed(i)*48+t*14)%51,1,2,gold)
    line(75,141,100,149,ink,4)
    line(74,149,103,141,'#572931',4)
    for(let i=0;i<26;i++){
      const x=seed(i)*160,y=156+seed(i+3)*12
      line(x,y,x+1,y-6,'#668175')
      if(i%2) star(x,y-6,cream)
    }
  }
}
