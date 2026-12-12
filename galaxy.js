(()=>{
 const worlds=[
  ['galaxy','Galaxy','A violet spiral turns slowly behind the pipeline.',[189,154,255],[58,73,180],0],
  ['aurora','Aurora','Green and violet ribbons fold across a polar sky.',[186,222,255],[60,120,145],1],
  ['obsidian','Obsidian','A cratered silver moon above a charcoal horizon.',[212,213,224],[65,69,82],2],
  ['daylight','Daylight','A warm sun and clouds over a pale morning sky.',[255,239,200],[215,125,56],0],
  ['neon-edge','Neon Edge','A teal planet hangs over a moving neon grid.',[97,253,227],[8,103,126],1],
  ['solar-dusk','Solar Dusk','An amber sun sets into a plum-colored sky.',[255,210,130],[200,63,81],0],
  ['ios-liquid','iOS Liquid','A polished blue-violet planet in frosted light.',[182,246,255],[121,86,219],3],
  ['ferro-glass','Ferro Glass','A gunmetal planet catches an edge of jade light.',[119,217,201],[74,75,111],3],
  ['ios-18','iOS 18','A pearl planet floats in soft pastel light.',[255,224,246],[102,160,231],3]
 ];
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),key='qf-pipeline-universe-v2',deck=document.querySelector('.galaxy-deck'), shelf=document.getElementById('worldShelf');
 const canvas=id=>document.getElementById(id), main=canvas('mainPlanet'),moon=canvas('moonPlanet'),sky=canvas('worldSky'),board=canvas('pipeCanvas');
 const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
 const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
 // Orthographic sphere: dominant light, terminator, procedural surface normals/texture and rim scattering.
 function renderSphere(c,world,offset=0){
  const ctx=c.getContext('2d');if(!ctx)return;
  const n=c.width,r=(n-5)/2,im=ctx.createImageData(n,n),pixels=im.data,[,,,,base,kind]=world,light=world[3];
  const craters=Array.from({length:15},(_,i)=>[hash(i,1)*2-1,hash(i,3)*2-1,.02+hash(i,7)*.12]);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=(i+.5-n/2)/r,y=(j+.5-n/2)/r,s=x*x+y*y;if(s>1.015)continue;
   const z=Math.sqrt(Math.max(0,1-s)),u=Math.atan2(x,z)+offset,v=Math.asin(clamp(y,-1,1));
   const lambert=clamp(-.49*x-.54*y+.68*z),rim=Math.pow(1-z,5)*(.13+lambert*.35);
   const spec=Math.pow(clamp(-.27*x-.30*y+.915*z),kind===3?42:25)*(kind===3?.74:.29);
   let tex=.51+.23*Math.sin(v*14+Math.sin(u*7)*.6)+.13*Math.cos(u*9-v*9)+.08*Math.sin(v*53+Math.sin(u*15))+.035*(2*hash(i,j)-1);
   if(kind===2){
    tex=.47+.11*Math.sin(u*18)*Math.cos(v*27)+.14*hash(i,j);
    for(const [a,b,d] of craters){const len=(x-a)**2+(y-b)**2;if(len<d*d*1.27)tex+=len<d*d*.84?-.25:.25;}
   }
   if(kind===3)tex=.56+.26*Math.sin(u*4+v*3)+.15*Math.sin(u*7+v*5);
   const k=4*(n*j+i),brightness=.075+.89*Math.pow(lambert,.81);
   for(let j=0;j<3;j++)pixels[k+j]=clamp((base[j]+(light[j]-base[j])*clamp(tex))*brightness+255*spec+light[j]*rim,0,255);
   pixels[k+3]=255*clamp((1-Math.sqrt(s))*r+.5);
  }
  ctx.putImageData(im,0,0);
 }
 let selected=worlds[0], visible=false, stamp=0, raf=0, w=0,h=0,dpr=1;
 const stars=Array.from({length:100},(_,i)=>[hash(i,12),hash(i,25),hash(i,31),hash(i,42)]);
 const spiral=Array.from({length:215},(_,i)=>[Math.sqrt(hash(i,57)),i%2*Math.PI+(hash(i,64)-.5)*.58,hash(i,79)]);
 function draw(ms){
  const ctx=sky.getContext('2d');if(!w||!h||!ctx)return;
  const id=selected[0], still=reduced.matches,t=still?0:ms*.001,pale=id==='daylight'||id==='ios-18';
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  for(const [x,y,size,phase] of stars.slice(0,pale?39:100)){
   ctx.globalAlpha=pale?.38:.28+.51*(.5+.5*Math.sin(t*.8+phase*6.28)); ctx.fillStyle=size>.8?'#d2dfff':'#fff';ctx.fillRect(w*x,h*y,size*1.7+.4,size*1.7+.4);
  }
  ctx.globalAlpha=1;
  if(id!=='galaxy')return;
  const R=Math.min(w,h)*.50,cx=.65*w,cy=.49*h;
  ctx.save();ctx.translate(cx,cy);ctx.rotate(-.42);ctx.scale(1,.53);
  const glow=ctx.createRadialGradient(0,0,0,0,0,R*.83);glow.addColorStop(0,'#ffe2de');glow.addColorStop(.12,'#d5acffad');glow.addColorStop(.45,'#7551c840');glow.addColorStop(1,'#4b439b00');ctx.fillStyle=glow;ctx.fillRect(-R,-R,2*R,2*R);
  for(const [d,a,scale] of spiral){const p=a+d*5+(1.3-d)*t*.025;ctx.globalAlpha=.26+.51*scale;ctx.fillStyle=d<.34?'#f9dcff':d<.7?'#a2a8ff':'#ba81ff';ctx.fillRect(Math.cos(p)*R*d,Math.sin(p)*R*d,.7+scale*2,.7+scale*2);}
  ctx.globalAlpha=1;ctx.strokeStyle='#c4c9ff52';
  for(const [i,rad] of [.57,.83,1].entries()){ctx.beginPath();ctx.arc(0,0,R*rad,0,Math.PI*2);ctx.stroke();
   const a=i*2.4+t*(.13-.025*i),sz=i===1?14:9;ctx.drawImage(moon,Math.cos(a)*R*rad-sz/2,Math.sin(a)*R*rad-sz/2,sz,sz/.53);}
  ctx.restore();
 }
 function loop(ms){raf=0;if(!visible||document.hidden||reduced.matches||!w)return;if(ms-stamp>=40){draw(ms);stamp=ms;}raf=requestAnimationFrame(loop);}
 function run(){if(raf){cancelAnimationFrame(raf);raf=0;}if(visible&&!document.hidden&&w){draw(performance.now());if(!reduced.matches)raf=requestAnimationFrame(loop);}}
 new ResizeObserver(()=>{
  w=board.clientWidth;h=board.clientHeight;dpr=Math.min(1.5,devicePixelRatio||1);
  sky.width=Math.ceil(w*dpr);sky.height=Math.ceil(h*dpr);run();
 }).observe(board);
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;run();}).observe(board);
 document.addEventListener('visibilitychange',run);reduced.addEventListener('change',run);
 function pulse(target){
  if(typeof navigator.vibrate==='function'){try{navigator.vibrate(12);}catch{}}
  if(!reduced.matches&&target?.animate)target.animate([{opacity:.67},{opacity:1}],{duration:240,easing:'ease-out'});
 }
 deck.addEventListener('qf-wire',event=>pulse(event.target));
 let saved='galaxy';try{saved=localStorage.getItem(key)||saved;}catch{}
 function visit(id,save=false){
  const n=Math.max(0,worlds.findIndex(w=>w[0]===id));selected=worlds[n];
  const [world,name,description]=selected;deck.dataset.world=world;
  canvas('worldName').textContent=name+' universe';canvas('worldDescription').textContent=description;
  canvas('worldIndex').textContent=String(n+1).padStart(2,'0')+' / '+String(worlds.length).padStart(2,'0');
  for(const b of shelf.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.world===world));
  renderSphere(main,selected);renderSphere(moon,selected,.61);run();
  if(save){
   try{localStorage.setItem(key,world);}catch{}
   pulse(shelf.querySelector('[aria-pressed="true"]'));
   if(!reduced.matches&&board.animate)board.animate([{filter:'brightness(1.35)'},{filter:'brightness(1)'}],{duration:420});
  }
 }
 for(const world of worlds){
  const [id,name]=world,button=document.createElement('button');button.type='button';button.className='world-button';button.dataset.world=id;button.setAttribute('aria-label','Enter '+name);
  const orb=document.createElement('canvas');orb.className='world-orb';orb.width=80;orb.height=80;orb.setAttribute('aria-hidden','true');renderSphere(orb,world);
  const caption=document.createElement('span');caption.textContent=name;button.append(orb,caption);button.onclick=()=>visit(id,true);shelf.append(button);
 }
 visit(saved);
 const focus=canvas('focusCanvas'),dialog=canvas('canvasDialog'),anchor=document.createComment('galaxy-deck position');deck.before(anchor);
 function restore(){anchor.after(deck);document.body.classList.remove('world-open');focus.textContent='Focus canvas';focus.focus({preventScroll:true});}
 dialog.addEventListener('close',restore);
 focus.onclick=()=>{
  if(dialog.open){dialog.close();return;}
  if(typeof dialog.showModal!=='function'){deck.scrollIntoView({block:'start'});return;}
  dialog.append(deck);focus.textContent='Back to Lab';document.body.classList.add('world-open');
  try{dialog.showModal();focus.focus({preventScroll:true});}catch{restore();}
 };
})();
