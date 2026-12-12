
const $=id=>document.getElementById(id), H=Hybrid;
const state={a:null,b:null,historyFile:null,report:null,artifact:null,busy:false,loading:false,shortlist:[],family:null,selected:null,familyCatalog:null};
const labels={a:'Parent A',b:'Parent B',historyFile:'History'};
const el=(tag,t,cls)=>{const n=document.createElement(tag);n.textContent=t;if(cls)n.className=cls;return n};
let dbPromise;
function db(){
 return dbPromise??=new Promise((res,rej)=>{
   let request=indexedDB.open('qf-offline-hybrid',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('files');
   request.onerror=()=>rej(request.error);
   request.onsuccess=()=>res(request.result);
 });
}
async function io(mode,fn){
 const d=await db();
 return new Promise((res,rej)=>{
  const tx=d.transaction('files',mode);const req=fn(tx.objectStore('files'));
  tx.oncomplete=()=>res(req.result);tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error);
 });
}
const get=k=>io('readonly',s=>s.get(k)), put=(k,v)=>io('readwrite',s=>s.put(v,k));
const catalogKey=()=>[state.a?.hash,state.b?.hash,state.historyFile?.hash].join('|');
function setup(){
 if(state.familyCatalog?.key!==catalogKey())state.familyCatalog=null;
 const locked=state.busy||state.loading;
 for(const id of ['a','b','historyFile','bundle','mode','method','confirm','forget'])$(id).disabled=locked;
 for(const button of $('shortlist').querySelectorAll('button'))button.disabled=locked;
 const family=$('mode').value==='family';
 const pipeline=$('mode').value==='pipeline';
 $('pipeline').hidden=!pipeline;$('confirm').parentElement.hidden=pipeline;$('run').hidden=pipeline;
 $('blendRow').hidden=family||pipeline;
 if(window.Pipe)Pipe.sync();
 $('run').textContent=family?'Build family offline':'Build and backtest offline';
 $('finalRun').disabled=locked||!state.selected||!$('confirm').checked;

 const a=state.a,b=state.b,p=state.historyFile?.value;
 $('aName').textContent=a?.value.chip_id||'Tap to import chip JSON';
 $('bName').textContent=b?.value.chip_id||'Tap to import chip JSON';
 $('child').textContent=a&&b?'✦ Parents linked':'✦ Awaiting both parents';
 $('historyFile').previousElementSibling.textContent=p?'Replace history (optional)':'Quant Foundry history JSON';
 $('historyDetails').textContent=p?'History loaded · '+p.scope.market+' '+p.scope.timeframe+' · '+p.windows.map(w=>w.start+' to '+w.end+' UTC').join(' / '):'On the PC use Hybrid Lab → Save offline iPhone history. Copy it and both chips into Files.';
 $('run').disabled=true;
 if(a&&b&&p&&!locked&&(family||$('confirm').checked)){
  try{H.check(a,b,p);$('run').disabled=false;}
  catch(e){$('formStatus').textContent=e.message;}
 }
}
function resetResults(){
 window.Pipe?.invalidate();
 state.family=null;state.selected=null;state.artifact=null;state.report=null;
 $('report').hidden=true;$('family').hidden=true;
}
$('mode').onchange=()=>{resetResults();setup();};
function showShortlist(){
 const list=$('shortlist');list.replaceChildren();list.hidden=!state.shortlist.length;
 for(const [i,item] of state.shortlist.entries()){
  const name=el('p','Qualified #'+(i+1)+' · '+item.value.chip_id,'note');
  const actions=el('div','','row short-actions');
  for(const k of ['a','b']){
   const btn=el('button','Use as '+labels[k]);btn.type='button';
   btn.onclick=async()=>{
    if(state.busy||state.loading)return;
    state[k]=item;resetResults();
    try{await put(k,item.text);}catch{}
    $('formStatus').textContent=labels[k]+' selected from the shortlist.';setup();
   };
   actions.append(btn);
  }
  list.append(name,actions);
 }
}
async function parseBundle(text){
 const out=await H.bundle(text);
 const raw=JSON.parse(text);
 out.parents.forEach((parent,i)=>parent.text=JSON.stringify(raw.chips[i]));
 out.history.text=JSON.stringify(raw.history);
 return out;
}
$('bundle').onchange=async()=>{
 const f=$('bundle').files[0];$('bundle').value='';if(!f||state.busy||state.loading)return;
 state.loading=true;setup();$('formStatus').textContent='Checking the iPhone pack…';
 try{
  H.require(f.size<=30*1024*1024,'Pack is too large. Export shorter replay windows.');
  const text=await f.text(), item=await parseBundle(text);
  state.shortlist=item.parents;state.historyFile=item.history;state.a=null;state.b=null;
  $('confirm').checked=false;resetResults();showShortlist();
  try{await io('readwrite',s=>{s.delete('a');s.delete('b');s.put(item.history.text,'historyFile');return s.put(text,'bundle');});
    $('formStatus').textContent='Pack loaded. Pick two parents, or bring a compatible chip of your own.';}
  catch{$('formStatus').textContent='Pack loaded for this session only. Device storage is unavailable.';}
 }catch(e){$('formStatus').textContent=e.message||'Could not import the iPhone pack.';}
 finally{state.loading=false;setup();}
};
async function parse(k,text){
 const history=k==='historyFile', item=await H.open(text,history?'qf_hybrid_replay':'hero_brain_chip');
 (history?H.pack:H.chip)(item.value);
 return item;
}
for(const k of ['a','b','historyFile']){
 $(k).onchange=async()=>{
  const f=$(k).files[0];$(k).value='';if(!f)return;
  state.loading=true;setup();$('formStatus').textContent='Checking '+labels[k]+'…';
  try{
   H.require(f.size<=(k==='historyFile'?24:2)*1024*1024,'File is too large. For history, export a shorter window.');
   const text=await f.text(), item=await parse(k,text);
   state[k]=item;resetResults();
   if(k==='historyFile')$('confirm').checked=false;
   try{await put(k,text);$('formStatus').textContent=labels[k]+' loaded and saved on this device.';}
   catch{$('formStatus').textContent=labels[k]+' loaded for this session only. Device storage is unavailable.';}
  }catch(e){$('formStatus').textContent=e.message||'Could not import the file.';}
  finally{state.loading=false;setup();}
 };
}
$('confirm').onchange=setup;
function exposed(p,ledger){
 const w=p.windows[1];
 return ledger.some(x=>x.market===p.scope.market&&w.start<x.end&&w.end>x.start);
}
async function consume(p,earlierOnly=false){
 try{
  const d=await db();
  return await new Promise((res,rej)=>{
   const tx=d.transaction('files','readwrite'), batch=tx.objectStore('files'), read=batch.get('ledger');
   let fresh=false;
   read.onsuccess=()=>{
    const prior=read.result||[];fresh=!earlierOnly&&!exposed(p,prior);
    const period={market:p.scope.market,start:p.windows[0].start,end:p.windows[earlierOnly?0:1].end};
    if(!prior.some(x=>x.market===period.market&&x.start<=period.start&&x.end>=period.end))batch.put([...prior,period],'ledger');
   };
   tx.oncomplete=()=>res({fresh,saved:true});
   tx.onabort=tx.onerror=()=>rej(tx.error);
  });
 }catch{return {fresh:false,saved:false};}
}
function renderFamily(f){
 const box=$('branches');box.replaceChildren();
 for(const branch of ['A','B']){
  const col=el('div','','');col.append(el('h3','Parent '+branch,'scenario'));
  for(const model of f.models.filter(m=>m.id.startsWith(branch))){
   const row=el('button',model.id+' · '+model.parent+'\n'+fmt(model.metrics[2]),'generation');
   row.style.whiteSpace='pre-line';row.type='button';row.setAttribute('aria-pressed','false');
   row.onclick=()=>{
    if(state.busy||state.loading)return;
    state.selected=model;
    for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===row));
    setup();
   };
   col.append(row);
  }
  box.append(col);
 }
 $('familyBase').textContent=f.baselines.map((arms,i)=>['No chip','Parent A','Parent B'][i]+': '+fmt(arms[2])).join(' · ');
 $('family').hidden=false;
 $('family').scrollIntoView({block:'nearest'});
}
function fmt(r){return r.net_r.toFixed(1)+'R net / '+r.drawdown_r.toFixed(1)+'R drop / '+r.positions+' trades';}
async function finish(m,f,pair=[state.a,state.b]){
 const [a,b]=pair,history=state.historyFile,p=history.value;
 state.busy=true;state.artifact=null;state.report=null;$('report').hidden=true;
 if(f)$('family').hidden=true;
 setup();$('formStatus').textContent='Replaying the frozen finalist on reserved dates…';
 try{
  await new Promise(r=>setTimeout(r,30));
  const exposure=await consume(p), r=H.evaluate(a,b,p,m);
  r.exportable=r.passed&&exposure.fresh&&exposure.saved;
  if(r.exportable)state.artifact=await H.payload(a,b,p,m);
  state.report={format:'qf_mobile_hybrid_report',version:1,research_only:true,scope:p.scope,
    parents:[a.value.chip_id,b.value.chip_id],history_sha256:history.hash,
    windows:p.windows.map(({start,end,rows,source_hashes})=>({start,end,setups:rows.length,source_hashes})),
    blend:{parentB:m.wB,cutoff_logit:m.cut,retention_target:m.retain},
    ...(m.recipe?{pipeline:m.recipe}:{}),
    ...(f?{family:{finalist:m.id,earlier_baselines:f.baselines,offspring:f.models.map(({id,parent,wB,cut,retain,metrics})=>({id,parent,parentB:wB,cutoff_logit:cut,retention_target:retain,metrics}))}}:{}),
    scenarios:['Recorded spread','1.5× spread','Worse fills (+0.25R per position)'],
    result:r,exposure,chip_sha256:state.artifact?.sha256??null};
  render();$('formStatus').textContent='Replay complete. No trades were placed.';
 }catch(e){$('formStatus').textContent=e.message||'Replay could not finish.';}
 finally{state.busy=false;state.selected=null;setup();}
}
$('run').onclick=async()=>{
 if($('run').disabled)return;
 const a=state.a,b=state.b,p=state.historyFile.value;
 const family=$('mode').value==='family';
 const weights=$('method').value==='auto'?[.25,.5,.75]:[Number($('method').value)];
 resetResults();state.busy=true;setup();
 $('formStatus').textContent='Comparing candidates on the earlier period…';
 try{
  await new Promise(r=>setTimeout(r,30));
  if(family){
   state.family=await H.family(a,b,p,i=>$('formStatus').textContent='Earlier replay · branch candidate '+i+' of 6');
   await consume(p,true);
   state.familyCatalog={key:catalogKey(),entries:await H.familySources(a,b,p,state.family)};
   renderFamily(state.family);
   $('formStatus').textContent='Earlier replay complete. Choose one finalist and confirm the reserved dates.';
  }else{
   const m=H.trial(a,b,p,weights);
   await finish(m,null);
  }
 }catch(e){$('formStatus').textContent=e.message||'Replay could not finish.';}
 finally{state.busy=false;setup();}
};
$('familyToPipeline').onclick=()=>{$('mode').value='pipeline';$('mode').onchange();$('pipeline').scrollIntoView({block:'start'});};
$('finalRun').onclick=()=>{if(!$('finalRun').disabled&&state.family)void finish(state.selected,state.family);};
function render(){
 const p=state.report, r=p.result;
 $('verdict').textContent=r.exportable?'Hybrid cleared the research gate':r.passed?'Research only: no fresh validation':'No hybrid qualified';
 $('summary').textContent=p.pipeline?'Custom pipeline · Reserved replay: '+p.windows[1].start+' to '+p.windows[1].end+' UTC.':(p.family?p.family.finalist+' · ':'')+Math.round(p.blend.parentB*100)+'% from Parent B. Reserved replay: '+p.windows[1].start+' to '+p.windows[1].end+' UTC.';
 const box=$('metrics');box.replaceChildren();
 const row=list=>{const x=el('div','','grid');for(const v of list)x.append(el('span',v));return x;};
 r.results.forEach((arms,i)=>{
  box.append(el('h3',p.scenarios[i],'scenario'),row(['Model','Net R','Max drop','Positions']));
  arms.forEach((c,j)=>box.append(row([['No chip','Parent A','Parent B','Hybrid'][j],c.net_r.toFixed(1),c.drawdown_r.toFixed(1),c.positions])));
 });
 if(!p.exposure.saved)box.append(el('p','Could not record use of the reserved dates on this device. Chip export is locked.','warning note'));
 else if(!p.exposure.fresh)box.append(el('p','This date range overlaps one already used here. Compare results, but do not export as a new winner.','warning note'));
 if(r.failures.length){const d=document.createElement('details');d.append(el('summary','Why it did not qualify'));r.failures.forEach(v=>d.append(el('p',v,'note')));box.append(d);}
 $('saveChip').disabled=!state.artifact;$('report').hidden=false;
 $('report').scrollIntoView({block:'nearest'});
}
function save(name,data){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download=name;document.body.append(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},30000);
}
$('saveReport').onclick=()=>{if(state.report)save('Hybrid-Lab-research-report.json',state.report)};
$('saveChip').onclick=()=>{if(state.artifact)save('Hybrid-Lab-research-chip.json',state.artifact)};
$('forget').onclick=async()=>{
 if(state.busy)return;
 try{await io('readwrite',s=>{s.delete('a');s.delete('b');s.delete('historyFile');return s.delete('bundle');});}catch{}
 for(const key of ['a','b','historyFile','report','artifact'])state[key]=null;
 resetResults();state.shortlist=[];showShortlist();$('confirm').checked=false;$('formStatus').textContent='Imported files cleared. This device still remembers used test dates.';setup();
};
async function boot(){
 state.loading=true;setup();
 if('serviceWorker' in navigator && isSecureContext){
  try{
   await navigator.serviceWorker.register('./sw.js');
   await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Offline setup timed out')),10000))]);
   $('install').textContent='Offline ready · Add to Home Screen in Safari.';
  }catch{$('install').textContent='Offline installation failed. Keep this tab open or try Safari again.';}
 }else $('install').textContent='Offline installation needs a secure Safari link.';
 try{const text=await get('bundle');if(text){state.shortlist=(await parseBundle(text)).parents;showShortlist();}}catch{}
 for(const k of ['a','b','historyFile'])try{const text=await get(k);if(text)state[k]=await parse(k,text);}catch{}
 state.loading=false;setup();
}
boot();
