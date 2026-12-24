/* Menu, the floor of records, the app panels, and the header when the live sky is off. */
{
const $=s=>document.querySelector(s),header=$('#top'),story=$('#story')
const nav=$('#nav'),menu=$('#menu')
function open(on){nav.classList.toggle('open',on);header.classList.toggle('open',on);menu.textContent=on?'Close':'Menu';menu.setAttribute('aria-expanded',on)}
menu.onclick=()=>open(!nav.classList.contains('open'))
addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){open(false);menu.focus()}})
document.addEventListener('click',e=>{if(nav.classList.contains('open')&&!e.target.closest('header'))open(false)})

/* the strips a phone's browser paints above and below the page match what is next to them (world.js does it during the story) */
const theme=$('meta[name=theme-color]'),foot=$('footer'),edge=(c,b)=>{if(theme.content!==c){theme.content=c;document.body.style.backgroundColor=b}}
const bar=()=>{
  const live=story.classList.contains('live'),y=scrollY>40
  if(!live){header.classList.toggle('solid',y);header.classList.toggle('day',y)}
  if(foot.getBoundingClientRect().top<1)edge('#0a1a5c','#0a1a5c');else if(scrollY>story.offsetHeight||!live&&y)edge('#ffffff','');else if(!live)edge('#2c3268','#2c3268')}
addEventListener('scroll',bar,{passive:true});bar()

/* past the story: a short fade instead of a rush through every scene. The words beside the arrow make way once the story starts */
const quiet=matchMedia('(prefers-reduced-motion:reduce)').matches
$('#ahead').onclick=e=>{if(quiet||!document.startViewTransition||e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();document.startViewTransition(()=>{location.hash='clients';$('#clients').focus({preventScroll:true})})}
const under=()=>{story.classList.toggle('under',scrollY>innerHeight*.2);story.classList.toggle('over',scrollY>story.offsetHeight-innerHeight*.45)}
addEventListener('scroll',under,{passive:true});under()

/* the floor of records: amber ones changed, the others didn't */
const field=$('#field'),ctx=field.getContext('2d')
const buttons=[...document.querySelectorAll('.switch button')],num=n=>n.toLocaleString('en-CA')
let only=true,cols,rows,fw,fh,fd,cells=[],sweep=9,clock=0,then=0,moving=false,mouse=null
const spot=(r,g,b)=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g_=x.createRadialGradient(32,32,0,32,32,32)
  g_.addColorStop(0,`rgba(${r},${g},${b},1)`);g_.addColorStop(.3,`rgba(${r},${g},${b},1)`);g_.addColorStop(.36,`rgba(${r},${g},${b},.36)`);g_.addColorStop(1,`rgba(${r},${g},${b},0)`);x.fillStyle=g_;x.fillRect(0,0,64,64);return c}
const AMBER=spot(255,184,80),WHITE=spot(214,228,255)
function lay(){
  fw=field.clientWidth;fh=field.clientHeight;fd=Math.min(devicePixelRatio||1,2);field.width=fw*fd;field.height=fh*fd
  cols=fw<700?26:58;rows=fw<700?26:24;cells=[]
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const h=Math.abs(Math.sin(i*127.1+j*311.7)*43758.5453)%1;cells.push({i,j,h,hot:h<.075})}
  say()
}
function say(){const hot=cells.filter(c=>c.hot).length;$('#dotsText').textContent=only?`${num(hot)} changed records processed. The other ${num(cells.length-hot)} stay where they are.`:`All ${num(cells.length)} records processed, including ${num(cells.length-hot)} that hadn’t changed.`}
function paint(){
  ctx.setTransform(fd,0,0,fd,0,0);ctx.clearRect(0,0,fw,fh)
  const wide=fw<700?1.5:1.18
  for(const c of cells){
    const d=1-c.j/(rows-1),z=1+d*d*3.4+d*1.1,x0=(c.i/(cols-1)-.5)*wide*2.1,wave=Math.sin(x0*3.2+clock*.8+c.j*.35)*.5+Math.sin(c.j*.55-clock*1.1)*.5
    let x=fw/2+x0*fw*.72/z,y=fh*.06+fh*.86/z
    let up=wave*9/z,r=(fw<700?3.1:5.4)*2/z+.5
    const front=(x/fw+.12*Math.sin(c.j)*.4),lit=only?0:Math.max(0,Math.min(1,(sweep*1.5-front)*5)),fade=only?Math.max(0,Math.min(1,1-(sweep*1.5-front)*4)):0
    const crest=Math.exp(-Math.pow((sweep*1.5-front)*7,2))
    let near=0;if(mouse){const mx=x-mouse[0],my=(y-mouse[1])*1.7;near=Math.exp(-(mx*mx+my*my)/9500)}
    up+=crest*22/z+near*20/z
    y-=up;const air=Math.min(1,Math.max(0,(4.9-z)/2.2)+.12)
    ctx.globalAlpha=.42*air;ctx.fillStyle='#8fb0ff';ctx.beginPath();ctx.ellipse(x,y,r*(1+near*.4),r*.62*(1+near*.4),0,0,7);ctx.fill()
    const on=Math.max(lit,fade,crest*.8,near*.55)
    if(c.hot){const s=r*(6.4+Math.sin(clock*2+c.h*80)*.7+near*3);ctx.globalAlpha=Math.min(1,air*1.25);ctx.drawImage(AMBER,x-s/2,y-s*.36,s,s*.72)}
    else if(on>.02){const s=r*5.4;ctx.globalAlpha=Math.min(1,on*air);ctx.drawImage(WHITE,x-s/2,y-s*.35,s,s*.7)}
  }
  ctx.globalAlpha=1
}
function tick(now){if(!moving)return;requestAnimationFrame(tick);const dt=Math.min(.05,(now-then)/1000);then=now;clock+=dt;sweep+=dt*.75;paint()}
function batch(v){only=v;sweep=quiet?9:0;say();buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===+only));if(quiet)paint()}
buttons.forEach((b,i)=>b.onclick=()=>batch(!!i))
lay();paint();addEventListener('resize',()=>{if(field.clientWidth!==fw||field.clientHeight!==fh){lay();paint()}})
if(!quiet){
  const box=$('.case');new IntersectionObserver(([e])=>{if(e.isIntersecting===moving)return;moving=e.isIntersecting;if(moving){then=performance.now();requestAnimationFrame(tick)}}).observe(field)
  box.addEventListener('pointermove',e=>{const r=field.getBoundingClientRect();mouse=[e.clientX-r.left,e.clientY-r.top]},{passive:true});box.addEventListener('pointerleave',()=>mouse=null)
  /* the app panels lean towards the pointer */
  for(const a of document.querySelectorAll('.app')){a.addEventListener('pointermove',e=>{const r=a.getBoundingClientRect();a.style.setProperty('--tx',((e.clientX-r.left)/r.width*2-1).toFixed(3));a.style.setProperty('--ty',((e.clientY-r.top)/r.height*2-1).toFixed(3))},{passive:true})
    a.addEventListener('pointerleave',()=>{a.style.setProperty('--tx',0);a.style.setProperty('--ty',0)})}
}

}
