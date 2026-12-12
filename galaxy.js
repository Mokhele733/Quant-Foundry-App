(()=>{
 const worlds=[
  ['aurora','Aurora','Electric auroras drift above an ice-blue giant.'],
  ['obsidian','Obsidian','A silver moon hangs above a near-black horizon.'],
  ['daylight','Daylight','Bright clouds and a white-blue planet fill an open sky.'],
  ['neon-edge','Neon Edge','A teal eclipse cuts through a pitch-black star field.'],
  ['solar-dusk','Solar Dusk','A copper sun sets across a rose-colored atmosphere.'],
  ['ios-liquid','iOS Liquid','An icy glass planet floats in a blue-violet haze.'],
  ['ferro-glass','Ferro Glass','Jade light runs across a violet magnetic field.'],
  ['ios-18','iOS 18','A pearl-blue world in pale, clear orbit.']
 ];
 const key='qf-pipeline-universe-v1', deck=document.querySelector('.galaxy-deck'), shelf=document.getElementById('worldShelf');
 let saved='aurora';
 try{saved=localStorage.getItem(key)||saved;}catch{}
 function visit(id,save=false){
  const index=worlds.findIndex(w=>w[0]===id);
  const n=index<0?0:index, [world,name,description]=worlds[n];
  deck.dataset.world=world;
  document.getElementById('worldName').textContent=name+' universe';
  document.getElementById('worldDescription').textContent=description;
  document.getElementById('worldIndex').textContent=String(n+1).padStart(2,'0')+' / 08';
  for(const b of shelf.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.world===world));
  if(save)try{localStorage.setItem(key,world);}catch{}
 }
 for(const [id,name] of worlds){
  const button=document.createElement('button');button.type='button';button.className='world-button';button.dataset.world=id;button.setAttribute('aria-label','Enter '+name);
  const orb=document.createElement('span');orb.className='world-orb';orb.setAttribute('aria-hidden','true');
  const caption=document.createElement('span');caption.textContent=name;
  button.append(orb,caption);button.onclick=()=>visit(id,true);shelf.append(button);
 }
 visit(saved);
})();
