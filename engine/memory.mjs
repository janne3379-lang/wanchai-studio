export function buildMemory({head,branch,files}){
 if(!/^[a-f0-9]{40}$/i.test(head)||typeof branch!=='string'||!branch||!Array.isArray(files))throw Error('INVALID_BINDING');
 const paths=new Set(), records=[];
 for(const f of files){
  if(typeof f.path!=='string'||!f.path||paths.has(f.path)||typeof f.text!=='string')throw Error('INVALID_SOURCE');
  paths.add(f.path);
  const lines=f.text.split(/\r?\n/);
  lines.forEach((text,i)=>{if(text.trim())records.push({path:f.path,line:i+1,text});});
 }
 return {head,branch,records,scope:'LOADED_SOURCES_ONLY'};
}
export function searchMemory(memory,terms,{limit=30,head=memory.head}={}){
 if(head!==memory.head)throw Error('STALE_MEMORY');
 if(!Array.isArray(terms)||!terms.length||terms.some(t=>typeof t!=='string'||!t.trim())||!Number.isInteger(limit)||limit<1||limit>200)throw Error('INVALID_QUERY');
 const normalized=terms.map(t=>t.normalize('NFC').toLowerCase());
 return memory.records.map(r=>({...r,score:normalized.filter(t=>r.text.normalize('NFC').toLowerCase().includes(t)).length})).filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.path.localeCompare(b.path)||a.line-b.line).slice(0,limit);
}

 // Explicit, source-grounded entity and event records; no inferred facts.
export function bindFacts(memory,facts){
 const ids=new Set(), records=new Map(memory.records.map(r=>[JSON.stringify([r.path,r.line]),r]));
 const result=facts.map(f=>{
  if(typeof f.id!=='string'||!f.id||ids.has(f.id)||!['person','event','relation'].includes(f.kind)||!Array.isArray(f.entities)||!f.entities.length||f.entities.some(x=>typeof x!=='string'||!x.trim())||typeof f.quote!=='string'||!f.quote.trim())throw Error('INVALID_FACT');
  ids.add(f.id);
  const source=records.get(JSON.stringify([f.path,f.line]));
  if(!source||!source.text.includes(f.quote))throw Error('UNSUPPORTED_FACT');
  if(f.date!=null&&(!/^\d{4}-\d{2}-\d{2}$/.test(f.date)||!Number.isFinite(Date.parse(f.date))||new Date(f.date).toISOString().slice(0,10)!==f.date))throw Error('INVALID_DATE');
  return {...f,entities:[...f.entities],verification:'QUOTE_PRESENT_SEMANTICS_UNVERIFIED'};
 });
 return {head:memory.head,branch:memory.branch,facts:result};
}
export function queryFacts(index,{head=index.head,entity,kind,from,to}={}){
 if(head!==index.head)throw Error('STALE_MEMORY');
 return index.facts.filter(f=>(!entity||f.entities.includes(entity))&&(!kind||f.kind===kind)&&(!from||(f.date&&f.date>=from))&&(!to||(f.date&&f.date<=to))).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.id.localeCompare(b.id));
}

export function collectCandidates(memory,{people=[]}={}){
 if(!Array.isArray(people)||people.some(p=>typeof p!=='string'||!p.trim()))throw Error('INVALID_PEOPLE');
 const out=[];
 for(const r of memory.records){
  const entities=[...new Set(people.filter(p=>r.text.includes(p)))];
  const dates=[...new Set(Array.from(r.text.matchAll(/(?<!\d)(\d{4})\s*(?:년\s*|[-.])\s*(\d{1,2})\s*(?:월\s*|[-.])\s*(\d{1,2})(?:일)?(?!\d)/g),m=>m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0')).filter(d=>Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d))];
  if(entities.length||dates.length)out.push({path:r.path,line:r.line,quote:r.text,entities,dates,kind:'MENTION_CANDIDATE',status:'UNVERIFIED',relationInferred:false,eventInferred:false});
 }
 return {head:memory.head,branch:memory.branch,candidates:out};
}

export function buildPersonnel(memory,people,history){
 const aliases=new Map(), ids=new Set();
 const norm=s=>s.normalize('NFC').trim().toLowerCase();
 for(const p of people){
  if(typeof p.id!=='string'||!p.id||ids.has(p.id)||typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.aliases))throw Error('INVALID_PERSON');
  ids.add(p.id);
  for(const a of [p.name,...p.aliases]){
   if(typeof a!=='string'||!a.trim())throw Error('INVALID_ALIAS');
   const k=norm(a);if(!aliases.has(k))aliases.set(k,new Set());aliases.get(k).add(p.id);
  }
 }
 const index=bindFacts(memory,history.map(h=>{
  if(!ids.has(h.person)||!Number.isInteger(h.episode)||h.episode<1||!['rank','unit'].includes(h.field)||typeof h.value!=='string'||!h.value.trim()||!h.quote?.includes(h.value))throw Error('INVALID_HISTORY');
  return {...h,kind:'person',entities:[h.person]};
 }));
 return {head:memory.head,aliases,history:index.facts};
}
export function personnelAt(index,name,episode,head=index.head){
 if(head!==index.head)throw Error('STALE_MEMORY');
 if(!Number.isInteger(episode)||episode<1)throw Error('INVALID_EPISODE');
 const ids=[...(index.aliases.get(name.normalize('NFC').trim().toLowerCase())||[])];
 if(ids.length!==1)return {status:ids.length?'AMBIGUOUS':'NOT_FOUND',ids};
 const fields={};
 for(const field of ['rank','unit']){
  const rows=index.history.filter(h=>h.person===ids[0]&&h.field===field&&h.episode<=episode);
  const latest=Math.max(...rows.map(h=>h.episode));
  const evidence=rows.filter(h=>h.episode===latest);
  fields[field]={status:!evidence.length?'UNKNOWN':new Set(evidence.map(h=>h.value)).size>1?'CONFLICT':'RECORDED',evidence};
 }
 return {status:'FOUND',id:ids[0],fields};
}
