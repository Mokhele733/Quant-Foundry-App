
(function(g){
 const F={body_ratio:[0,1],sweep_occurred:[0,1],rr_ratio:[.5,10],bos_displacement_atr:[0,10],session_id:[0,3]};
 const valid=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
 const require=(x,m)=>{if(!x)throw Error(m)};
 const day=s=>{require(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s),'Use valid UTC dates.');const t=Date.parse(s+'T00:00:00Z');require(Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s,'Invalid UTC date.');return t/1000;};
 const names=a=>Array.isArray(a)&&a.length===5&&new Set(a).size===5&&a.every(x=>Object.hasOwn(F,x));
 const clip=x=>Math.max(-20,Math.min(20,x));
 async function hash(s){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function open(text,format){
  const e=JSON.parse(text);
  require(e?.format===format&&e.version===1&&typeof e.payload==='string'&&typeof e.sha256==='string','Choose the matching Quant Foundry JSON file.');
  require(await hash(e.payload)===e.sha256,'The file checksum did not match.');
  return {value:JSON.parse(e.payload),hash:e.sha256};
 }
 function chip(c){
  require(c&&typeof c.chip_id==='string'&&c.strategy_id==='smc_bos'&&c.feature_contract==='smc_bos_ohlc_v1'&&names(c.inputs),'Select a portable SMC Break of Structure chip.');
  require(c.model?.type==='logistic_linear','Unsupported chip model.');
  for(const [v,lo,hi] of [[c.model.weights,-1e6,1e6],[c.scaler?.mean,-1e6,1e6],[c.scaler?.scale,1e-6,1e6]])require(Array.isArray(v)&&v.length===5&&v.every(x=>valid(x,lo,hi)),'Invalid or unsupported chip parameters.');
  require(valid(c.model.bias,-1e6,1e6)&&valid(c.model.cutoff_logit,-20,20),'Invalid cutoff or bias.');
  require(Array.isArray(c.supported_setups)&&c.supported_setups.length&&day(c.training?.start_date_utc)<=day(c.training?.end_date_utc),'The chip is missing scope or training dates.');
  return c;
 }
 function pack(p){
  require(p?.simulation==='qf_portable_replay_v1'&&p.scope&&typeof p.scope.market==='string'&&['M1','M5','M15','H1'].includes(p.scope.timeframe)&&names(p.features),'Unsupported history format or scope.');
  require(Array.isArray(p.windows)&&p.windows.length===2&&p.windows[0].end===p.windows[1].start,'History needs two consecutive UTC windows.');
  for(const w of p.windows){
   const a=day(w.start), b=day(w.end);let prior=-Infinity;
   require(b>a&&b-a<=180*86400&&Array.isArray(w.source_hashes)&&w.source_hashes.length===2&&w.source_hashes.every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)),'Invalid history window or source hashes.');
   require(Array.isArray(w.rows)&&w.rows.length>=1&&w.rows.length<=60000,'There are too few or too many replay rows.');
   for(const r of w.rows){
    require(Array.isArray(r)&&r.length===7&&[r[0],r[1],r[2],r[4]].every(Number.isSafeInteger)&&r[0]>=a&&r[0]>=prior&&r[1]>r[0]&&r[2]>r[1]&&r[2]<=b&&(r[4]===0||(r[4]>r[1]&&r[4]<=b))&&Number.isFinite(r[3])&&Number.isFinite(r[5]),'Invalid or out-of-order replay row.');
    require(Array.isArray(r[6])&&r[6].length===5&&r[6].every((x,i)=>valid(x,...F[p.features[i]])&&(!['session_id','sweep_occurred'].includes(p.features[i])||Number.isInteger(x))),'Invalid replay features.');
    prior=r[0];
   }
  }
  return p;
 }
 function check(a,b,p){
  require(a.hash!==b.hash&&a.value.chip_id!==b.value.chip_id,'Choose two different parent chips.');
  const ok=c=>c.supported_setups.some(s=>s.market===p.scope.market&&s.timeframe===p.scope.timeframe);
  require(ok(a.value)&&ok(b.value),'Both parents must support the history market and timeframe.');
  require(p.windows[0].start>a.value.training.end_date_utc&&p.windows[0].start>b.value.training.end_date_utc,'Both windows must begin after the parents finished training.');
 }
 function affine(c,features){
  const w=features.map(n=>{const i=c.inputs.indexOf(n);return c.model.weights[i]/c.scaler.scale[i]});
  const b=features.reduce((y,n,i)=>y-c.scaler.mean[c.inputs.indexOf(n)]*w[i],c.model.bias);
  return {w,b,cut:c.model.cutoff_logit};
 }
 function parentLogits(c,features,rows){
  const indexes=c.inputs.map(n=>features.indexOf(n));
  return rows.map(r=>clip(indexes.reduce((z,j,i)=>z+c.model.weights[i]*((r[6][j]-c.scaler.mean[i])/c.scaler.scale[i]),c.model.bias)));
 }
 const logits=(m,rows)=>rows.map(r=>clip(m.w.reduce((z,w,i)=>z+w*r[6][i],m.b)));
 function play(rows,vals,cut,stress,worse=false){
  let next=0, net=0, peak=0, drop=0, n=0;
  for(let i=0;i<rows.length;i++){
    const r=rows[i],exit=r[stress?4:2];if(exit<=0||r[1]<next||(vals&&vals[i]<cut))continue;
    next=exit;net+=r[stress?5:3]-(worse?.25:0);n++;peak=Math.max(peak,net);drop=Math.max(drop,peak-net);
  }
  return {net_r:net,drawdown_r:drop,positions:n};
 }
 const scenarios=[[false,false],[true,false],[true,true]];
 function trial(a,b,p,weights){
  check(a,b,p);
  const rows=p.windows[0].rows;
  const A=affine(a.value,p.features), B=affine(b.value,p.features);
  let best=null;
  for(const wB of weights){
   const m={w:A.w.map((w,i)=>(1-wB)*w+wB*B.w[i]),b:(1-wB)*A.b+wB*B.b,wB};
   const candidate=calibrate(m,rows,[.3,.5,.7]);
   if(candidate&&(!best||candidate.q>best.q||(candidate.q===best.q&&candidate.dd<best.dd)))best=candidate;
  }
  require(best,'The calibration data did not produce an executable blend.');
  return best;
 }
 function calibrate(m,rows,retentions){
  const L=logits(m,rows), S=[...L].sort((x,y)=>x-y);
  let best=null;
  for(const retain of retentions){
   const point=S[Math.floor((S.length-1)*(1-retain))];
   const logistic=x=>1/(1+Math.exp(-x));
   let k=S.length-1;while(k>=0&&S[k]>=point)k--;
   const pr=k>=0?(logistic(point)+logistic(S[k]))/2:logistic(point);
   const cut=clip(Math.log(pr/(1-pr)));
   const M=scenarios.map(([s,f])=>play(rows,L,cut,s,f));
   if(M.some(x=>!x.positions))continue;
   const q=Math.min(...M.map(x=>x.net_r)), dd=Math.max(...M.map(x=>x.drawdown_r));
   if(!best||q>best.q||(q===best.q&&dd<best.dd))best={...m,retain,cut,q,dd};
  }
  return best;
 }
 const generated=new WeakMap();
 function pipelineCheck(a,b,p){
  require(a&&b&&a.hash!==b.hash&&a.value.chip_id!==b.value.chip_id,'Choose two different source chips.');
  for(const c of [a,b]){
   const origin=generated.get(c);
   if(origin){
    require(origin===p,'Build the family again with this replay.');
    require(p.windows[1].start>c.value.training.end_date_utc,'Family training overlaps reserved dates.');
   }else{
    require(c.value.supported_setups.some(s=>s.market===p.scope.market&&s.timeframe===p.scope.timeframe),'Both inputs must match the replay market and timeframe.');
    require(p.windows[0].start>c.value.training.end_date_utc,'Use earlier replay dates after this source chip finished training.');
   }
  }
 }
 function pipeline(a,b,p,recipe){
  pipelineCheck(a,b,p);
  const A=affine(a.value,p.features),B=affine(b.value,p.features);
  const pick=(x,y,key)=>key==='a'?x:key==='b'?y:(1-recipe.wB)*x+recipe.wB*y;
  const m={w:p.features.map((n,i)=>pick(A.w[i],B.w[i],recipe.features[n])),b:pick(A.b,B.b,recipe.bias),wB:recipe.wB,recipe};
  require(m.w.every(w=>valid(w,-1e6,1e6))&&valid(m.b,-1e6,1e6),'This mix exceeds the portable chip limits.');
  const rows=p.windows[0].rows,c=calibrate(m,rows,recipe.gate==='auto'?[.3,.5,.7]:[Number(recipe.gate)]);
  require(c,'No executable hybrid on the earlier data. Try a different mix or filter.');
  const arms=[null,parentLogits(a.value,p.features,rows),parentLogits(b.value,p.features,rows),logits(c,rows)];
  const cuts=[0,A.cut,B.cut,c.cut];
  return {model:c,metrics:arms.map((v,i)=>play(rows,v,cuts[i],true,true))};
 }
 async function family(a,b,p,progress=()=>{}){
  check(a,b,p);
  const rows=p.windows[0].rows;
  const P=[null,parentLogits(a.value,p.features,rows),parentLogits(b.value,p.features,rows)];
  const table=(L,c)=>scenarios.map(([s,f])=>play(rows,L,c,s,f));
  const baselines=[table(P[0],0),table(P[1],a.value.model.cutoff_logit),table(P[2],b.value.model.cutoff_logit)];
  const models=[], seen=new Set();
  for(let g=1;g<=3;g++)for(const branch of ['A','B']){
   await new Promise(r=>setTimeout(r,0));
   progress((g-1)*2+(branch==='A'?1:2));
   const lean=1/(3*2**(g-1)), weight=branch==='A'?lean:1-lean;
   // Each generation mixes the branch's previous affine score with its original parent 50/50.
   const model=trial(a,b,p,[weight]);
   const scores=logits(model,rows), key=JSON.stringify([model.w,model.b,model.cut]);
   if(seen.has(key))continue;
   seen.add(key);
   models.push({...model,id:branch+g,parent:g===1?'A × B':branch+(g-1)+' × '+branch,metrics:table(scores,model.cut)});
  }
  return {models,baselines};
 }
 async function familySources(a,b,p,f){
  check(a,b,p);
  const parentStats=f.baselines.slice(1).map(row=>row[2]);
  const roots=[a,b].map((c,i)=>({chip:c,metrics:parentStats[i],scenarios:f.baselines[i+1],name:'Original '+(i?'B':'A'),
    roots:[{chip_id:c.value.chip_id,sha256:c.hash,share:1}]}));
  const offspring=await Promise.all(f.models.map(async m=>{
   const fingerprint=await hash(JSON.stringify([a.hash,b.hash,p.scope,p.windows[0].start,p.windows[0].end,p.windows[0].source_hashes,m.w,m.b,m.cut]));
   const envelope=await payload(a,b,p,m,'QF-FAMILY-'+fingerprint.slice(0,16));
   const chip={value:JSON.parse(envelope.payload),hash:envelope.sha256};
   generated.set(chip,p);
   return {chip,metrics:m.metrics[2],scenarios:m.metrics,name:'Offspring '+m.id,generation:m.id,lineage:m.parent,
     roots:roots.map((entry,i)=>({...entry.roots[0],share:i?m.wB:1-m.wB}))};
  }));
  return [...roots,...offspring];
 }
 function shares(recipe,inputs,features){
  return Object.fromEntries([...features,'base_score'].map(key=>{
   const side=key==='base_score'?recipe.bias:recipe.features[key];
   const b=side==='a'?0:side==='b'?1:recipe.wB, pair=[1-b,b], combined=new Map();
   inputs.forEach((input,i)=>input.roots.forEach(root=>{
    const old=combined.get(root.sha256);
    combined.set(root.sha256,{...root,share:(old?.share||0)+root.share*pair[i]});
   }));
   return [key,{inputs:inputs.map((input,i)=>({chip_id:input.chip.value.chip_id,share:pair[i]})),originals:[...combined.values()].filter(x=>x.share>0)}];
  }));
 }
 async function bundle(text){
  const q=JSON.parse(text);
  require(q?.format==='qf_hybrid_bundle'&&q.version===1&&Array.isArray(q.chips)&&q.chips.length>=1&&q.chips.length<=3,'Choose a Quant Foundry iPhone pack with 1–3 chips.');
  const history=await open(JSON.stringify(q.history),'qf_hybrid_replay');
  const p=pack(history.value);
  const parents=await Promise.all(q.chips.map(c=>open(JSON.stringify(c),'hero_brain_chip')));
  const ids=new Set(), hashes=new Set();
  for(const entry of parents){
   const c=chip(entry.value);
   require(c.supported_setups.some(s=>s.market===p.scope.market&&s.timeframe===p.scope.timeframe)&&p.windows[0].start>c.training.end_date_utc,'Pack contains a chip that does not match this replay.');
   require(!ids.has(c.chip_id)&&!hashes.has(entry.hash),'Pack contains duplicate chips.');
   ids.add(c.chip_id);hashes.add(entry.hash);
  }
  return {history,parents};
 }
 function evaluate(a,b,p,m){
  const rows=p.windows[1].rows;
  const LA=parentLogits(a.value,p.features,rows),LB=parentLogits(b.value,p.features,rows),LC=logits(m,rows);
  const results=scenarios.map(([s,f])=>[play(rows,null,0,s,f),play(rows,LA,a.value.model.cutoff_logit,s,f),play(rows,LB,b.value.model.cutoff_logit,s,f),play(rows,LC,m.cut,s,f)]);
  const failures=[];
  if(p.windows[0].rows.length<100)failures.push('Calibration had fewer than 100 setups.');
  results.forEach((r,i)=>{const c=r[3],n=['Recorded spread','1.5× spread','Worse fills'][i];
   const min=Math.max(100,m.recipe?.limits?.min_positions||0);
   const cap=m.recipe?.limits?.max_drawdown_r;
   if(c.positions<min)failures.push(n+': fewer than '+min+' hybrid positions.');
   if(typeof cap==='number'&&c.drawdown_r>cap+1e-9)failures.push(n+': hybrid drawdown exceeded your '+cap+'R cap.');
   if(c.net_r<=0||r.slice(0,3).some(x=>c.net_r<=x.net_r+1e-9))failures.push(n+': return did not beat every baseline.');
   if(r.slice(0,3).some(x=>c.drawdown_r>x.drawdown_r+1e-9))failures.push(n+': drawdown was worse than a baseline.');
  });
  return {results,failures,passed:failures.length===0};
 }
 async function payload(a,b,p,m,id='QF-MOBILE-HYB-'+crypto.randomUUID().slice(0,8)){
  const c=chip({chip_id:id,strategy_id:'smc_bos',feature_contract:'smc_bos_ohlc_v1',inputs:p.features,
    scaler:{mean:[0,0,0,0,0],scale:[1,1,1,1,1]},model:{type:'logistic_linear',weights:m.w,bias:m.b,cutoff_logit:m.cut},
    supported_setups:[p.scope],training:{start_date_utc:[a.value.training.start_date_utc,b.value.training.start_date_utc].sort()[0],
      end_date_utc:new Date((day(p.windows[0].end)-86400)*1000).toISOString().slice(0,10)},research_only:true});
  const body=JSON.stringify(c);
  return {format:'hero_brain_chip',version:1,payload:body,sha256:await hash(body)};
 }
 g.Hybrid={require,hash,open,chip,pack,check,trial,family,familySources,shares,bundle,pipelineCheck,pipeline,evaluate,payload,play};
})(globalThis);
