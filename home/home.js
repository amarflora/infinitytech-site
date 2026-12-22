/* Menu, film, the 60-dot example, and the header when the live sky is off. */
{
const $=s=>document.querySelector(s),header=$('#top'),story=$('#story')
const nav=$('#nav'),menu=$('#menu')
function open(on){nav.classList.toggle('open',on);header.classList.toggle('open',on);menu.textContent=on?'Close':'Menu';menu.setAttribute('aria-expanded',on)}
menu.onclick=()=>open(!nav.classList.contains('open'))
addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){open(false);menu.focus()}})
document.addEventListener('click',e=>{if(nav.classList.contains('open')&&!e.target.closest('header'))open(false)})

/* without the live sky the board simply shows the new gate */
if(!story.classList.contains('live')){const f=$('.flaps');f.classList.add('new');for(const b of f.children)b.textContent=b.dataset.to}

const bar=()=>{if(story.classList.contains('live'))return;const y=scrollY>40;header.classList.toggle('solid',y);header.classList.toggle('day',y)}
addEventListener('scroll',bar,{passive:true});bar()

const dots=$('#dots'),changed=[3,14,21,33,37,40,52,58],buttons=[...document.querySelectorAll('.switch button')]
dots.innerHTML='<i></i>'.repeat(60)
function batch(only){
  [...dots.children].forEach((d,i)=>{d.style.transitionDelay=i*9+'ms';d.className=changed.includes(i)?'new':only?'':'on'})
  $('#dotsText').textContent=only?'8 changed records processed. The other 52 stay where they are.':'All 60 records processed, including 52 that hadn’t changed.'
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===+only))
}
buttons.forEach((b,i)=>b.onclick=()=>batch(!!i));batch(true)

const film=$('#theater'),movie=film.querySelector('video'),sound=$('#sound')
function play(){if(film.open)return;film.showModal();if(!movie.hasAttribute('src'))movie.src='motion/story.mp4';movie.muted=true;movie.currentTime=0;movie.play().catch(()=>{})}
$('#watch').onclick=play
$('#closeFilm').onclick=()=>film.close()
film.onclick=e=>{if(e.target===film)film.close()}
film.onclose=()=>{movie.pause();if(location.hash==='#film')history.replaceState(null,'',location.pathname)}
sound.onclick=()=>{movie.muted=!movie.muted}
movie.onvolumechange=()=>{sound.setAttribute('aria-pressed',!movie.muted);sound.textContent=movie.muted?'Sound off':'Sound on'}
if(location.hash==='#film')play()
addEventListener('hashchange',()=>{if(location.hash==='#film')play()})
}
