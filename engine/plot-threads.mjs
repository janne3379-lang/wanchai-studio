export function buildThreads({head,memory,records}){
 if(!/^[a-f0-9]{40}$/i.test(head)||memory.head!==head||!Array.isArray(records))throw Error('INVALID_BINDING');
 const ids=new Set(),positions=new Set();
 const rows=records.map(r=>{
 if(typeof r.id!=='string'||!r.id.trim()||ids.has(r.id)||typeof r.thread!=='string'||!r.thread.trim()||!['OPEN','PROGRESS','RESOLVE','REOPEN'].includes(r.action)||!Number.isInteger(r.episode)||r.episode<1||!Number.isInteger(r.order)||r.order<0)throw Error('INVALID_RECORD');
 const key=JSON.stringify([r.thread,r.episode,r.order]);
 if(positions.has(key))throw Error('AMBIGUOUS_ORDER');
 if(!r.source||typeof r.source.quote!=='string'||!r.source.quote.trim()||!memory.records.some(x=>x.path===r.source.path&&x.line===r.source.line&&x.text.includes(r.source.quote)))throw Error('MISSING_EVIDENCE');
 ids.add(r.id);positions.add(key);return JSON.parse(JSON.stringify(r));
 }).sort((a,b)=>a.episode-b.episode||a.order-b.order);
 const states=new Map();
 for(const r of rows){
 const s=states.get(r.thread);
 if(r.action==='OPEN'&&s===undefined)states.set(r.thread,'OPEN');
 else if(r.action==='PROGRESS'&&s==='OPEN')continue;
 else if(r.action==='RESOLVE'&&s==='OPEN')states.set(r.thread,'RESOLVED');
 else if(r.action==='REOPEN'&&s==='RESOLVED')states.set(r.thread,'OPEN');
 else throw Error('INVALID_TRANSITION:'+r.id);
 }
 return {head,rows,semantic:'UNVERIFIED',officialAdmission:false};
}
export function threadsAt(index,{head,episode,order}){
 if(head!==index.head||!Number.isInteger(episode)||episode<1||!Number.isInteger(order)||order<0)throw Error('INVALID_QUERY');
 const map=new Map();
 for(const r of index.rows){
 if(r.episode>episode||(r.episode===episode&&r.order>order))continue;
 if(!map.has(r.thread))map.set(r.thread,{thread:r.thread,firstEpisode:r.episode,status:'OPEN',history:[]});
 const t=map.get(r.thread);t.history.push(r);t.status=r.action==='RESOLVE'?'RESOLVED':'OPEN';t.lastEpisode=r.episode;
 }
 const threads=[...map.values()];
 return {head,threads,unresolved:threads.filter(t=>t.status==='OPEN'),semantic:'UNVERIFIED',officialAdmission:false};
}
