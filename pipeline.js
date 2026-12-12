window.Pipe=(()=>{
 const board=$('pipeCanvas'),svg=$('pipeLines'),nodes={},ports={},wire={};
 const specs={
  a:['Parent A','chip',[],[['a.out','Chip','model']]],
  b:['Parent B','chip',[],[['b.out','Chip','model']]],
  data:['Replay history','data',[],[['data.out','Earlier','data']]],
  mix:['Feature mix','recipe',[['mix.a','A','model'],['mix.b','B','model']],[['mix.out','Mix','mix']]],
  gate:['Setup filter','recipe',[['gate.mix','Mix','mix'],['gate.data','Data','data']],[['gate.out','Chip','ready']]],
  out:['Hybrid output','result',[['out.in','Chip','ready']],[]]
 };
 const modelInputs=['mix.a','mix.b','gate.mix','gate.data','out.in'];
 let armed=null,drag=null,float=null,candidate=null,ticket=0,ident='', message='',running=false,lastRecipe=null;
 const sourceSelect={},sourceStats={},sourceDetails={},chosen={};
 for(const side of ['a','b']){
  const pane=el('div','','source-card'),label=el('label','Source '+side.toUpperCase()),select=document.createElement('select');
  select.id='pipeSource-'+side;label.htmlFor=select.id;
  const stats=el('p','','note'),details=el('details','',''),table=el('div','','');
  details.append(el('summary','Earlier replay details','note'),table);
  pane.append(label,select,stats,details);$('pipeRack').append(pane);
  sourceSelect[side]=select;sourceStats[side]=stats;sourceDetails[side]=table;
  select.onchange=()=>{chosen[side]=select.value;changed();};
 }
 function catalog(){return state.familyCatalog?.entries||[];}
 function input(side){return catalog().find(x=>x.chip.hash===chosen[side]);}
 function scopeText(p){return p.scope.market+' · '+p.scope.timeframe;}
 function limits(){
  return {max_drawdown_r:$('pipeMaxDd').value===''?null:Math.max(0,Number($('pipeMaxDd').value)),
    min_positions:Math.max(1,Math.trunc(Number($('pipeMinN').value)||1))};
 }
 function updateRack(lock){
  const entries=catalog(),p=state.historyFile?.value;
  const rule=limits(),dd=rule.max_drawdown_r??Infinity,n=rule.min_positions;
  const ranked=entries.filter(e=>e.generation&&e.metrics.drawdown_r<=dd&&e.metrics.positions>=n)
    .sort((a,b)=>b.metrics.net_r-a.metrics.net_r||a.metrics.drawdown_r-b.metrics.drawdown_r||b.metrics.positions-a.metrics.positions||a.generation.localeCompare(b.generation));
  const options=entries.slice(0,2).concat(ranked);
  $('pipeRanking').hidden=!entries.length;$('pipeRack').hidden=!entries.length;
  $('pipeToFamily').disabled=lock;
  for(const id of ['pipeMinN','pipeMaxDd'])$(id).disabled=lock;
  $('pipeCatalogNote').textContent=entries.length?'Earlier replay · '+scopeText(p)+' · '+p.windows[0].start+' to '+p.windows[0].end+' UTC.':'Build Family on the earlier window to rank offspring here.';
  $('pipeRankRule').textContent=ranked.length+' of '+Math.max(0,entries.length-2)+' offspring meet your filters. Ranked by net R under tougher costs. Originals stay available. Final export applies your cap and at least 100 positions in every scenario.';
  for(const [i,side] of ['a','b'].entries()){
   const select=sourceSelect[side];
   if(options.length&&!options.some(e=>e.chip.hash===chosen[side]))chosen[side]=options[i].chip.hash;
   const signature=options.map(x=>x.chip.hash).join('|');
   if(select.dataset.options!==signature){
    select.dataset.options=signature;select.replaceChildren(...options.map((item,j)=>{
     const o=el('option',(j>1?'#'+(j-1)+' · ':'')+item.name);o.value=item.chip.hash;return o;
    }));
   }
   select.value=chosen[side]||'';select.disabled=lock;
   const item=input(side);
   sourceStats[side].textContent=item?fmt(item.metrics)+' · '+scopeText(p)+' · '+item.chip.value.chip_id:'';
   const table=sourceDetails[side];
   if(table.dataset.source!==(item?.chip.hash||'')){
    table.dataset.source=item?.chip.hash||'';
    table.replaceChildren(...(item?.scenarios||[]).map((m,j)=>el('p',['Recorded spread','1.5× spread','Worse fills'][j]+': '+fmt(m),'note')));
   }
  }
 }
 $('pipeToFamily').onclick=()=>{$('mode').value='family';$('mode').onchange();$('run').scrollIntoView({block:'center'});};
 for(const id of ['pipeMaxDd','pipeMinN'])$(id).oninput=()=>changed();

 function port(side,name,label,type){
  const n=el('button',label,'pipePort');n.type='button';n.dataset.side=side;n.dataset.type=type;n.dataset.port=name;
  n.setAttribute('aria-label',specs[name.split('.')[0]][0]+' '+label+' '+(side==='out'?'output':'input'));
  ports[name]=n;return n;
 }
 for(const [id,[title,kind,inputs,outputs]] of Object.entries(specs)){
  const n=el('div','','pipeNode'),head=el('div',title,'pipeHead'),meta=el('div','','pipeMeta'),mini=el('div','','pipeMini'),row=el('div','','pipePorts');
  n.dataset.kind=kind;const l=el('div','','pipeSide'),r=el('div','','pipeSide');
  for(const t of inputs)l.append(port('in',...t));
  for(const t of outputs)r.append(port('out',...t));
  row.append(l,r);n.append(head,meta,mini,row);board.append(n);nodes[id]={n,head,meta,mini};
  head.addEventListener('pointerdown',e=>{
   if(e.button!==0||state.busy||running)return;e.preventDefault();head.setPointerCapture(e.pointerId);
   const box=n.getBoundingClientRect();drag={id,dx:e.clientX-box.left,dy:e.clientY-box.top};
  });
  head.addEventListener('pointermove',e=>{if(drag?.id!==id)return;
   const r=board.getBoundingClientRect(),maxX=board.clientWidth-n.offsetWidth,maxY=board.clientHeight-n.offsetHeight;
   n.style.left=Math.max(2,Math.min(maxX-2,e.clientX-r.left-drag.dx))+'px';
   n.style.top=Math.max(2,Math.min(maxY-2,e.clientY-r.top-drag.dy))+'px';draw();
  });
  head.onpointerup=head.onpointercancel=()=>{drag=null;};
 }
 const featureNames={body_ratio:'Candle body',sweep_occurred:'Sweep',rr_ratio:'Reward to risk',bos_displacement_atr:'Break strength',session_id:'Session'};
 const selectors={};
 for(const [key,label] of Object.entries(featureNames)){
  const wrap=el('div','',''),l=el('label',label),s=document.createElement('select');s.id='src-'+key;l.htmlFor=s.id;
  for(const [val,txt] of [['mix','Blend'],['a','Parent A'],['b','Parent B']]){const o=el('option',txt);o.value=val;s.append(o);}
  wrap.append(l,s);$('pipeFeatures').append(wrap);selectors[key]=s;
 }
 function changed(msg=''){
  ticket++;candidate=null;lastRecipe=null;message=msg;$('pipeReceipt').hidden=true;$('pipeConfirm').checked=false;$('pipePreview').hidden=true;
  state.artifact=null;state.report=null;$('report').hidden=true;sync();
 }
 function link(src,dst){
  if(!ports[src]||!ports[dst]||ports[src].dataset.side!=='out'||ports[dst].dataset.side!=='in'||ports[src].dataset.type!==ports[dst].dataset.type){
   message='Those sockets don’t match. Connect chip to chip, or history to data.';sync();return;
  }
  const twin=dst==='mix.a'?'mix.b':dst==='mix.b'?'mix.a':null;
  if(twin&&wire[twin]===src){message='Use a different parent for the second input.';sync();return;}
  wire[dst]=src;armed=null;changed();ports[dst].dispatchEvent(new Event('qf-wire',{bubbles:true}));
 }
 let cblock={until:0,ports:[]};
 for(const [id,n] of Object.entries(ports)){
  n.onclick=()=>{
   if((Date.now()<cblock.until&&cblock.ports.includes(id))||running||state.busy)return;
   if(n.dataset.side==='out'){armed=armed===id?null:id;message=armed?'Output selected. Tap an input socket.':'';sync();return;}
   if(armed)link(armed,id);else if(wire[id]){delete wire[id];changed('Wire removed.');}
  };
  if(n.dataset.side==='in')continue;
  let start=null;
  n.onpointerdown=e=>{if(e.button!==0||running||state.busy)return;start=[e.clientX,e.clientY];n.setPointerCapture(e.pointerId);};
  n.onpointermove=e=>{if(!start||(!float&&Math.hypot(e.clientX-start[0],e.clientY-start[1])<8))return;
   armed=id;float=[e.clientX,e.clientY];draw();};
  n.onpointerup=e=>{start=null;if(!float)return;float=null;
   const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-port]');
   cblock={until:Date.now()+100,ports:[id,hit?.dataset.port]};
   if(hit?.dataset.side==='in')link(id,hit.dataset.port);else sync();
  };
  n.onpointercancel=()=>{start=null;float=null;sync();};
 }
 function draw(){
  if($('pipeline').hidden)return;
  svg.replaceChildren();const r=svg.getBoundingClientRect();
  const xy=(id)=>{const p=ports[id],q=p.getBoundingClientRect();return [q.left-r.left+(p.dataset.side==='out'?q.width-10:10),q.top-r.top+q.height/2];};
  function line(a,b,color,ghost=false){
   const ns='http://www.w3.org/2000/svg', path=document.createElementNS(ns,'path'),k=Math.max(17,Math.abs(a[0]-b[0])*.34);
   const d=`M ${a[0]} ${a[1]} C ${a[0]+k} ${a[1]+4}, ${b[0]-k} ${b[1]-8}, ${b[0]} ${b[1]}`;
   path.setAttribute('d',d);
   path.setAttribute('fill','none');path.setAttribute('stroke',color);path.setAttribute('stroke-width','2.5');if(ghost)path.setAttribute('stroke-dasharray','5 4');svg.append(path);
   if(!ghost){const flow=path.cloneNode();flow.setAttribute('class','signal-flow');svg.append(flow);}
  }
  for(const [inlet,outlet] of Object.entries(wire))line(xy(outlet),xy(inlet),ports[outlet].dataset.type==='data'?'var(--world-data, #ffcd78)':'var(--world-signal, #73f3c8)');
  if(float&&armed)line(xy(armed),[float[0]-r.left,float[1]-r.top],'#b4a8ff',true);
  for(const [id,p] of Object.entries(ports)){
   p.classList.toggle('armed',id===armed);
   p.classList.toggle('linked',!!wire[id]||Object.values(wire).includes(id));
  }
  const count=Object.keys(wire).length;
  $('wireProgress').textContent=count+' / 5 links';
  $('wireHint').textContent=message||(armed?'Output selected. Tap a matching input.':count===5?'All links connected. Return to the Lab to build.':'Drag a wire or tap its two ports.');
 }
 let lastWidth=0;
 function layout(force=false){
  const w=board.clientWidth;if(!w)return;
  if(w===lastWidth&&!force){draw();return;}lastWidth=w;
  const wide=w>=620, compact=matchMedia('(max-width: 600px)').matches;
  const map=compact?{a:[.025,14],b:[.51,14],mix:[.025,133],data:[.51,133],gate:[.025,252],out:[.51,252]}:wide?{a:[.04,22],b:[.04,180],data:[.26,355],mix:[.28,92],gate:[.52,217],out:[.75,100]}:
    {a:[.04,14],b:[.52,14],mix:[.04,154],data:[.52,154],gate:[.30,319],out:[.30,483]};
  for(const [id,[x,y]] of Object.entries(map)){const n=nodes[id].n;n.style.left=Math.min(x*w,w-n.offsetWidth-6)+'px';n.style.top=y+'px';}
  draw();
 }
 new ResizeObserver(()=>layout()).observe(board);
 matchMedia('(max-width: 600px)').addEventListener('change',()=>layout(true));
 function blocker(){
  if(!state.a||!state.b||!state.historyFile)return 'Load history and two original parents above.';
  if(!catalog().length)return 'Run Family first to create the source shortlist and backtest results.';
  try{H.pipelineCheck(input('a')?.chip,input('b')?.chip,state.historyFile.value);}catch(e){return e.message;}
  if(!modelInputs.every(id=>wire[id]))return 'Wire both parents into Feature mix, then wire Mix and Earlier history into Setup filter. Connect its chip to Hybrid output.';
  return '';
 }
 function sync(){
  const key=catalogKey();
  if(key!==ident){ident=key;ticket++;candidate=null;lastRecipe=null;delete chosen.a;delete chosen.b;$('pipeConfirm').checked=false;$('pipePreview').hidden=true;$('pipeReceipt').hidden=true;message='';}
  const lock=running||state.busy||state.loading;
  const p=state.historyFile?.value;
  updateRack(lock);
  for(const side of ['a','b']){
   const e=input(side);
   nodes[side].head.textContent='Source '+side.toUpperCase()+(e?' · '+e.name:'');
   nodes[side].meta.textContent=e?p.scope.timeframe+' · '+fmt(e.metrics):'Choose a ranked source above';
   nodes[side].mini.textContent=e?p.scope.timeframe+' · '+e.metrics.positions+' positions':'Pick a chip above';
  }
  nodes.data.meta.textContent=p?p.scope.market+' · '+p.scope.timeframe:'Import a pack above';
  nodes.mix.meta.textContent='Pick which parent supplies each input';
  nodes.gate.meta.textContent='Learn cutoff from earlier dates';
  nodes.out.meta.textContent=candidate?'One hybrid built':'One custom chip';
  nodes.data.mini.textContent=p?p.scope.timeframe+' · Earlier dates':'Load history above';
  nodes.mix.mini.textContent='Combine scores';nodes.gate.mini.textContent='Set cutoff';
  nodes.out.mini.textContent=candidate?'Hybrid built':'One custom chip';
  const why=blocker();
  $('pipeStatus').textContent=message||why||'Pipeline wired. Build a hybrid and preview it on earlier data.';
  for(const n of [...Object.values(ports),...Object.values(selectors),$('pipeReset'),$('pipeWeight'),$('pipeBias'),$('pipeGate')])n.disabled=lock;
  $('pipeBuild').disabled=lock||!!why;
  $('pipeSave').disabled=!lastRecipe||lock;
  $('pipeConfirm').disabled=!candidate||lock;
  $('pipeFinal').disabled=!candidate||!$('pipeConfirm').checked||lock;
  layout();
 }
 $('pipeReset').onclick=()=>{for(const k in wire)delete wire[k];armed=null;layout(true);changed('Wires cleared.');};
 for(const n of [...Object.values(selectors),$('pipeBias'),$('pipeGate'),$('pipeWeight')])n.oninput=()=>{
  $('pipeWeightLabel').textContent=$('pipeWeight').value+'%';changed();
 };
 $('pipeConfirm').onchange=sync;
 $('pipeBuild').onclick=async()=>{
  if($('pipeBuild').disabled)return;
  running=true;const revision=++ticket;message='Building one hybrid on earlier dates…';sync();
  try{
   await new Promise(r=>setTimeout(r,30));
   if(ticket!==revision)return;
   const sources=[input(wire['mix.a'][0]),input(wire['mix.b'][0])], [a,b]=sources.map(s=>s.chip),p=state.historyFile.value;
   const recipe={format:'qf_pipeline_recipe',version:1,parents:[a.value.chip_id,b.value.chip_id],parent_sha256:[a.hash,b.hash],history_sha256:state.historyFile.hash,scope:p.scope,limits:limits(),wires:{...wire},wB:Number($('pipeWeight').value)/100,features:Object.fromEntries(Object.entries(selectors).map(([k,s])=>[k,s.value])),bias:$('pipeBias').value,gate:$('pipeGate').value};
   recipe.contributions=H.shares(recipe,sources,p.features);
   recipe.source_cards=sources.map(s=>({chip_id:s.chip.value.chip_id,name:s.name,branch:s.lineage||null,earlier_stress:s.metrics,earlier_scenarios:s.scenarios}));
   const v=H.pipeline(a,b,p,recipe);
   await consume(p,true);
   if(ticket!==revision)return;
   candidate={...v,a,b};lastRecipe=recipe;
   showReceipt(recipe);$('pipeConfirm').checked=false;
   const box=$('pipePreview');box.replaceChildren(el('h3','Earlier replay · tougher costs','scenario'));
   for(const [i,m] of v.metrics.entries())box.append(el('p',['No chip','Mix input A','Mix input B','Custom hybrid'][i]+': '+fmt(m),'note'));
   box.hidden=false;message='Hybrid built. Check the preview before opening the reserved test.';
  }catch(e){candidate=null;$('pipePreview').hidden=true;message=e.message;}
  finally{running=false;sync();}
 };
 function showReceipt(recipe){
  const box=$('pipeReceipt'),details=el('details','',''),labels={...featureNames,base_score:'Base score'};
  const pc=n=>Number((n*100).toFixed(1))+'%';
  details.open=true;details.append(el('summary','Contribution breakdown'));
  details.append(el('p','Shares describe the inputs to the score, not profit attribution.','note'));
  for(const [name,row] of Object.entries(recipe.contributions)){
   const p=el('p',labels[name]+': '+row.inputs.map((x,i)=>pc(x.share)+' '+recipe.source_cards[i].name).join(' / '),'note');
   if(recipe.source_cards.some(x=>x.branch))p.append(el('small','Original lineage: '+row.originals.map(x=>pc(x.share)+' '+x.chip_id).join(' / ')));
   details.append(p);
  }
  box.replaceChildren(details);box.hidden=false;
 }
 $('pipeSave').onclick=()=>{if(lastRecipe)save('Hybrid-Lab-pipeline-recipe.json',lastRecipe);};
 $('pipeFinal').onclick=async()=>{
  if($('pipeFinal').disabled)return;
  const c=candidate;
  await finish(c.model,null,[c.a,c.b]);
  candidate=null;$('pipeConfirm').checked=false;message='Reserved test finished. This window is now used on this device.';sync();
 };
 return {sync,invalidate(){ticket++;candidate=null;lastRecipe=null;message='';$('pipeReceipt').hidden=true;$('pipePreview').hidden=true;$('pipeConfirm').checked=false;}};
})();
Pipe.sync();
