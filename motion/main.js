const entries={"home": "index.html", "data": "data-engineering.html", "apps": "ios-development.html", "work": "our-work.html", "case": "snowflake-migration.html", "about": "about.html", "contact": "contact.html", "pages": "pages-and-places.html", "bodhi": "bodhi-path.html"}
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
all('.projects').forEach(el=>el.append($('#portfolio').content.cloneNode(true)))
const stories=[
 ['Infinity Tech Inc. &nbsp; / &nbsp; Toronto, Canada','Complex data.<br><em>Simple experiences.</em>','We build enterprise data platforms on AWS and Snowflake, and native apps for iPhone and iPad.','Explore our work','work'],
 ['01 &nbsp; / &nbsp; Data engineering','Process only<br><em>what changed.</em>','We helped one enterprise cut Snowflake compute costs by 35–40% with incremental loads and better warehouse sizing.','See how it works','data'],
 ['02 &nbsp; / &nbsp; Native iOS','From an idea<br><em>to the App Store.</em>','Explore two apps we designed and shipped, from a handwritten travel journal to illustrated stories for families.','Explore iOS apps','apps']
]
let chapter=0,paused=matchMedia('(prefers-reduced-motion:reduce)').matches,elapsed=0
let mapOpen=false
const reel=$('.journey'),filmEl=$('.film')
function scene(n){
 chapter=n;elapsed=0;mapOpen=false
 const [place,title,desc,label,link]=stories[n]
 $('#words').innerHTML='<div class="eyebrow"><i></i>'+place+'</div><h1>'+title+'</h1><p>'+desc+'</p>'
 $('#explore').textContent=label;$('#explore').href=destination(link)
 $('#mapSwitch').hidden=n!==1
 $('#mapSwitch').textContent='View flight path'
 all('.timeline button').forEach((b,i)=>b.setAttribute('aria-pressed',i===n))
 document.dispatchEvent(new Event('focusEarth'))
}
$('#mapSwitch').onclick=()=>{
 if(reel.offsetHeight-filmEl.offsetHeight<8)window.scrollTo(0,0)
 mapOpen=!mapOpen
 $('#mapSwitch').textContent=mapOpen?'Back to data':'View flight path'
 if(mapOpen){
  $('#words h1').innerHTML='Late data.<br><em>Right answer.</em>'
  $('#words p').textContent='An order ships, then an older message arrives. Can it put the wrong status back?'
  $('#explore').textContent='Try the pipeline demo';$('#explore').href=document.body.dataset.entry?'data-engineering.html#pipeline-demo':'#pipeline-demo'
  document.dispatchEvent(new Event('focusEarth'))
 }else scene(1)
}
function updateReel(){
 if($('#home').hidden)return
 const space=reel.offsetHeight-filmEl.offsetHeight
 if(space<8)return
 const n=Math.round(Math.min(1,Math.max(0,-reel.getBoundingClientRect().top/space))*2)
 if(n!==chapter)scene(n)
}
window.addEventListener('scroll',updateReel,{passive:true})
window.addEventListener('resize',updateReel)
function choose(n){
 const space=reel.offsetHeight-filmEl.offsetHeight
 if(space>8||window.scrollY>8)window.scrollTo({top:Math.max(0,space*n/2),behavior:'instant'})
 scene(n)
}
function statusMotion(){
 $('#transport').setAttribute('aria-label',paused?'Play motion':'Pause motion')
 $('#transport path').setAttribute('d',paused?'M5 3L17 10L5 17Z':'M5 3h3v14H5zm7 0h3v14h-3z')
 $('.film').classList.toggle('paused',paused); document.body.classList.toggle('quiet',paused)
}
$('#transport').onclick=()=>{paused=!paused;statusMotion();document.dispatchEvent(new Event('wakeEarth'))}
statusMotion()
all('.timeline button').forEach((b,i)=>b.onclick=()=>choose(i))
const products=[
 {id:'pages',name:'Pages & Places',icon:'motion/pages-and-places.png',kind:'Travel journal',tag:'Keep the details a camera misses.',copy:'Type a note or write by hand. Add a photo, record the sounds on the street and trace the trip on a map. Your journal syncs through private iCloud and can lock with Face ID.',apple:'6832316526',path:'',shots:['motion/pp-1-day.jpg','motion/pp-2-trip.jpg','motion/pp-9-passport.jpg'],tabs:['Journal','Trips','Passport'],demo:'Stamp your passport',prompt:'Pick a stop to add a sample stamp to this page.'},
 {id:'bodhi',name:'Bodhi Path',icon:'motion/bodhi-path.png',kind:'Stories for families',tag:'A little time together at the end of the day.',copy:'Explore 30 illustrated Buddhist stories with read-aloud narration, gentle quizzes and colouring pages. Adults can pause over a daily verse and write in a private journal.',apple:'6833278839',path:'bodhipath/',shots:['motion/bp-01-d-hare-moon-9.jpg','motion/bp-03-p-quiz2.jpg'],tabs:['Story','Quiz'],demo:'A moment of kindness',prompt:'A friend is sitting alone at lunch. What could you do to help them feel included?'}]
for(const a of products){
 const url='https://amarflora.github.io/pagesandplaces/'+a.path
 const intro='<img class="icon" src="'+a.icon+'" alt=""><div class="eyebrow">'+a.kind+'</div><h2>'+a.name+'</h2><p>'+a.copy+'</p>'
 const shot='<img class="shot" src="'+a.shots[0]+'" alt="'+a.name+' screenshot" loading="lazy">'
 $('#appList').insertAdjacentHTML('beforeend','<section class="wrap columns"><div>'+intro+'<a class="btn" href="#'+a.id+'">Explore '+a.name+'</a></div><div class="show '+a.id+'">'+shot+'</div></section>')
 let el=$('#'+a.id)
 const buttons=items=>items.map(t=>'<button>'+t+'</button>').join('')
 el.innerHTML='<section class="wrap columns tall"><div>'+intro.replaceAll('h2>','h1>')+'<a class="btn" href="https://apps.apple.com/app/id'+a.apple+'">View on the App Store</a><div class="actions"><a class="text" href="apps.html#try-'+(a.id==='pages'?'pages-and-places':'bodhi-path')+'">Full app demo</a><a class="text" href="'+url+'">App support</a><a class="text" href="'+url+'privacy.html">App privacy</a></div></div><div class="show '+a.id+'">'+shot+'<div class="tabs">'+buttons(a.tabs)+'</div></div></section><section class="soft"><div class="wrap columns"><div><div class="eyebrow">Interactive preview</div><h2>'+a.demo+'</h2><p>'+a.prompt+'</p><div class="choices">'+buttons(a.id==='pages'?['Toronto','Lisbon','Kyoto']:['Invite them over','Wait for someone else'])+'</div></div><div class="sample" aria-live="polite"></div></div></section><section class="wrap"><h2>'+a.tag+'</h2><a href="#apps" class="text">Browse both apps</a></section>'
 const tabs=[...el.querySelectorAll('.tabs button')]
 tabs.forEach((b,i)=>b.onclick=()=>{tabs.forEach(t=>t.setAttribute('aria-pressed',b===t));el.querySelector('.shot').src=a.shots[i];el.querySelector('.shot').alt=a.name+' — '+a.tabs[i];if(!paused&&el.offsetWidth)el.querySelector('.shot').animate([{opacity:.35,transform:'perspective(850px) rotateY(-24deg)'},{opacity:1,transform:'perspective(850px) rotateY(0deg)'}],{duration:480,easing:'ease-out'})})
 tabs[0].click()
 const sample=el.querySelector('.sample')
 sample.innerHTML=a.id==='pages'?'Your first stop awaits.':'What would you do?'
 const choices=[...el.querySelectorAll('.choices button')]
 choices.forEach((b,i)=>b.onclick=()=>{
  if(a.id==='pages'){
   if(!sample.children.length)sample.textContent=''
   sample.insertAdjacentHTML('beforeend','<div class="stamp">'+['CAN','PRT','JPN'][i]+'<small>'+b.textContent+'</small></div>');b.disabled=true
  }else sample.textContent=i?'They might be nervous about asking to join. Try offering them a seat.':'“Want to sit with us?” A few words can make it easier for someone to join in.'
 })
 if(a.id==='pages'){const clear=document.createElement('button');clear.textContent='Clear';clear.onclick=()=>{sample.textContent='Your first stop awaits.';choices.forEach(b=>b.disabled=false)};el.querySelector('.choices').append(clear)}
}
const events=[['07:00','Packed'],['07:05','Shipped'],['07:02','Packed']]
let index=0,last
let parcelAt=.02,parcelFrame
function move(target){
 const line=$('.trackline'),length=line.getTotalLength(),start=performance.now(),origin=parcelAt
 cancelAnimationFrame(parcelFrame)
 function step(now){
  const f=paused||target===.02?1:Math.min(1,(now-start)/1300)
  parcelAt=origin+(target-origin)*f*f*(3-2*f)
  const p=line.getPointAtLength(parcelAt*length)
  $('.parcel').setAttribute('transform','translate('+p.x+' '+p.y+')')
  line.style.strokeDashoffset=1-parcelAt
  if(f<1)parcelFrame=requestAnimationFrame(step)
 }
 step(start)
}
function incoming(n){
 move([.02,.5,.5][n])
 const [time,status]=events[n]
 if(!n){last=null;$('#log').replaceChildren()}
 const accept=!last||time>last
 if(accept){last=time;$('#status').textContent=status;$('#status').classList.toggle('changed',n>0)}
 $('#log').insertAdjacentHTML('beforeend','<div class="line"><span>'+time+' · '+status+'</span><span>'+(accept?'Published':'Ignored · older')+'</span></div>')
 $('#explain').textContent=['The first message says the order is packed. Ship it to send the next update.','The status now says Shipped. Next, deliver a delayed message from 7:02 that still says Packed.','The status stays on Shipped. The pipeline compared event times and ignored the older message, even though it arrived last.'][n]
 $('#event').textContent=['Ship the order','Send late update','Run again'][n]
}
$('#event').onclick=()=>incoming(index=(index+1)%3)
$('#reset').onclick=()=>incoming(index=0)
incoming(0)
function menu(on){$('#nav').classList.toggle('open',on);$('#menu').textContent=on?'Close':'Menu';$('#menu').setAttribute('aria-expanded',on)}
$('#menu').onclick=()=>menu(!$('#nav').classList.contains('open'))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#nav').classList.contains('open')){menu(false);$('#menu').focus()}})
const titles={home:'Data engineering & native iOS apps',data:'Data engineering',apps:'iOS apps',pages:'Pages & Places',bodhi:'Bodhi Path',work:'Our work',case:'Cloud migration',about:'About',privacy:'Privacy',contact:'Get in touch'}
const theater=$('#theater'), movie=theater.querySelector('video')
function openFilm(){
 if(theater.open)return
 theater.showModal()
 document.documentElement.classList.add('watching')
 if(!movie.hasAttribute('src'))movie.src='motion/story.mp4'
 movie.muted=true
 movie.currentTime=0
 movie.play().catch(()=>{})
}
$('#watch').onclick=openFilm
$('#sound').onclick=()=>{movie.muted=!movie.muted}
movie.onvolumechange=()=>{
 $('#sound').setAttribute('aria-pressed',String(!movie.muted))
 $('#sound').textContent=movie.muted?'Sound off':'Sound on'
}
theater.onclose=()=>{
 movie.pause()
 document.documentElement.classList.remove('watching')
 if(location.hash==='#film')history.replaceState(null,'','#home')
 document.dispatchEvent(new Event('wakeEarth'))
}
$('#closeFilm').onclick=()=>theater.close()
$('#filmsWork').onclick=()=>theater.close()
theater.onclick=e=>{if(e.target===theater)theater.close()}
const layers=[
 $('#layerText').textContent,
 'Spark standardizes dates, removes duplicate orders and sends incomplete records to a separate queue for review.',
 'Snowflake stores the cleaned records. dbt tests keys and relationships before publishing the reporting tables.',
 'QuickSight reads the tested tables so finance and operations can compare daily orders using the same definitions.'
]
function picker(selector,render){
 const choices=all(selector)
 choices.forEach((b,i)=>b.onclick=()=>{
  choices.forEach(x=>x.setAttribute('aria-pressed',x===b))
  render(i)
 })
}
picker('.layers button',i=>$('#layerText').textContent=layers[i])
function refreshExample(incremental){
 const grid=$('#records')
 grid.replaceChildren()
 for(let i=0;i<60;i++){
  const tile=document.createElement('i')
  if(!incremental||[3,14,21,33,37,40,52,58].includes(i))tile.className='loaded'
  tile.style.animationDelay=i*8+'ms'
  grid.append(tile)
 }
 $('#recordText').textContent=incremental?'8 changed records processed. The other 52 stay in place.':'All 60 records processed, including 52 that stayed the same.'
}
picker('.switches button',refreshExample)
refreshExample(1)

let previousPage='home',topicChosen=false
/* the question above the message follows the choice, and the button the visitor came from */
const form=$('#inquiry'),prompts={'Data project':'Where does your data live today, and what goes wrong with it?','iOS app':'What should the app do, and who is it for?',Other:'What do you have in mind?'}
function ask(){
 const topic=form.elements.topic.value
 $('#prompt').textContent=(topic==='Data project'&&location.search==='?costs'?'Which platform do you run, and which part of it costs too much?':prompts[topic])+' A few lines are enough.'
}
form.addEventListener('change',e=>{if(e.target.name==='topic'){topicChosen=true;ask()}})
function destination(k){return document.body.dataset.entry?entries[k]:'#'+k}
function route(){
 let page=location.hash.slice(1)||document.body.dataset.entry||'home'
 if(page==='pipeline-demo'||page==='gate-demo'){
   page='data'
   requestAnimationFrame(()=>$('#pipeline-demo').scrollIntoView({block:'start'}))
 }
 if(page==='contact'&&!topicChosen){
   const app=['apps','pages','bodhi'].includes(previousPage)||location.search==='?ios'
   form.elements.topic.value=app?'iOS app':'Data project';ask()
 }
 if(page!=='film'&&theater.open)theater.close()
 if(page==='film')openFilm()
 if(page==='loop')requestAnimationFrame(()=>$('.hero').scrollIntoView()); if(page==="case-study")page="case"; if(page==="approach")page="about"; if(!Object.hasOwn(titles,page))page='home'
 previousPage=page
 if(document.body.dataset.entry){
  const ios=['apps','pages','bodhi'].includes(page)
  all('a[href^="contact.html"]').forEach(a=>a.href=entries.contact+(ios?'?ios':''))
 }
 if(page==='home'){
  if(document.body.dataset.entry&&document.body.dataset.entry!=='home'){location.replace('index.html'+location.hash);return}
  scene(0)
 }
 menu(false)
 all('.page').forEach(el=>el.hidden=el.id!==page)
 $('#invitation').hidden=page==='contact'
 document.title=titles[page]+' | Infinity Tech Inc.'
 all('nav a').forEach(a=>a.setAttribute('aria-current',a.getAttribute('href')===destination({case:'work',pages:'apps',bodhi:'apps'}[page]||page)?'page':'false'))
 $('header').classList.toggle('solid',!['home','apps','data','work','about','case'].includes(page))
 window.scrollTo(0,0);$('main').focus({preventScroll:true})
}
if(document.body.dataset.entry){
 all('a[href^="#"]').forEach(a=>{const key=a.hash.slice(1);if(entries[key])a.href=entries[key]})
}
window.addEventListener('hashchange',route)
document.addEventListener('click',e=>{const link=e.target.closest('a');if(link&&link.getAttribute('href').startsWith('#')&&link.hash===location.hash){if(link.hash==='#home')scene(0);route()}})
window.addEventListener('scroll',()=>$('header').classList.toggle('scroll',scrollY>32),{passive:true})
route()
const feedback=$('#feedback'),rescue=$('#rescue'),send=form.querySelector('button'),thanks=$('#thanks')
function details(){return Object.fromEntries(new FormData(form))}
const written=d=>[d.message,'',d.name,d.email,d.company,d.budget&&'Budget: '+d.budget,d.timeline&&'Timeline: '+d.timeline].filter((line,i)=>line||i===1).join('\n')
$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(written(details()));feedback.textContent='Copied. Paste it into an email to contact@infinitytech.ca.'}
 catch{feedback.textContent='Clipboard unavailable. Select your text to copy it manually.'}
}
function sending(on){send.disabled=on;send.classList.toggle('sending',on);send.querySelector('span').textContent=on?'Sending…':'Send message'}
form.onsubmit=async e=>{
 e.preventDefault()
 if(send.disabled)return
 const d=details()
 if(!d.name.trim()||!d.message.trim()){feedback.textContent='Please add your name and a few words about your project.';return}
 sending(true);rescue.hidden=true;feedback.textContent=''
 /* the delivery service can take most of a minute to confirm */
 const slow=setTimeout(()=>feedback.textContent='Still sending. This can take up to a minute, so please keep this page open.',5000)
 try{
  const reply=await fetch('https://formsubmit.co/ajax/d3c96b093dce6f1a0744aa15de5a9bfd',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({topic:d.topic,name:d.name,email:d.email,company:d.company,budget:d.budget,timeline:d.timeline,message:d.message,_subject:'Infinity Tech enquiry · '+d.topic,_template:'table'}),signal:AbortSignal.timeout(75000)})
  if(!reply.ok||String((await reply.json()).success)!=='true')throw Error()
  const ios=d.topic==='iOS app',more=thanks.querySelector('.btn')
  thanks.querySelector('h2').textContent='Thank you, '+d.name.trim()+'.'
  thanks.querySelector('p').textContent='Your message is with us. We usually reply within one business day, to '+d.email.trim()+'.'
  more.textContent=ios?'See our iOS work':'Read the case study';more.href=destination(ios?'apps':'case')
  form.hidden=true;thanks.hidden=false;thanks.focus({preventScroll:true});thanks.scrollIntoView({block:'center'})
  form.reset();topicChosen=false;feedback.textContent=''
 }catch{
  const back=details()
  $('#ownMail').href='mailto:contact@infinitytech.ca?subject='+encodeURIComponent('Infinity Tech enquiry · '+back.topic)+'&body='+encodeURIComponent(written(back))
  feedback.textContent='We couldn’t confirm that your message was sent. Your words are still here: try again, or send them from your own email.';rescue.hidden=false
 }
 finally{clearTimeout(slow);sending(false)}
}
const reveals=new IntersectionObserver(entries=>{for(const item of entries)if(item.isIntersecting){item.target.classList.add('revealed');reveals.unobserve(item.target)}},{threshold:.12})
all('.project,.hero-inner,.board,.departure .wrap,.logos>div,.show,.sample').forEach(el=>reveals.observe(el))
