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
