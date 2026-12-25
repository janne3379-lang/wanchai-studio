export function buildKnowledge({head,memory,records}){
 if(!/^[a-f0-9]{40}$/i.test(head)||memory.head!==head||!Array.isArray(records))throw Error('INVALID_BINDING');
 const ids=new Set();
 const rows=records.map(r=>{
 if(typeof r.id!=='string'||!r.id.trim()||ids.has(r.id)||!['RELATION','KNOWLEDGE'].includes(r.kind)||typeof r.person!=='string'||!r.person.trim()||typeof r.target!=='string'||!r.target.trim()||typeof r.value!=='string'||!r.value.trim()||!Number.isInteger(r.episode)||r.episode<1||!Number.isInteger(r.order)||r.order<0)throw Error('INVALID_RECORD');
 if(r.kind==='KNOWLEDGE'&&!['KNOWN','UNKNOWN','HEARSAY','FORGOTTEN'].includes(r.value))throw Error('INVALID_KNOWLEDGE');
 if(!r.source||typeof r.source.quote!=='string'||!r.source.quote.trim()||!memory.records.some(x=>x.path===r.source.path&&x.line===r.source.line&&x.text.includes(r.source.quote)))throw Error('MISSING_EVIDENCE');
 ids.add(r.id);return JSON.parse(JSON.stringify(r));
 });
 return {head,rows,semantic:'UNVERIFIED',officialAdmission:false};
}
export function knowledgeAt(index,{head,person,target,kind,episode,order}){
 if(head!==index.head||!['RELATION','KNOWLEDGE'].includes(kind)||!Number.isInteger(episode)||episode<1||!Number.isInteger(order)||order<0)throw Error('INVALID_QUERY');
 const rows=index.rows.filter(r=>r.person===person&&r.target===target&&r.kind===kind&&(r.episode<episode||(r.episode===episode&&r.order<=order))).sort((a,b)=>b.episode-a.episode||b.order-a.order);
 if(!rows.length)return {status:'UNKNOWN',value:null,evidence:[]};
 const evidence=rows.filter(r=>r.episode===rows[0].episode&&r.order===rows[0].order),values=[...new Set(evidence.map(r=>r.value))];
 return {status:values.length===1?'RECORDED':'CONFLICT',value:values.length===1?values[0]:null,evidence,semantic:'UNVERIFIED',officialAdmission:false};
}
