const fields=new Set(['rank','unit','role','health','life','employment']);
export function buildCharacterState({head,memory,records}){
 if(!/^[a-f0-9]{40}$/i.test(head)||memory.head!==head||!Array.isArray(records))throw Error('INVALID_BINDING');
 const ids=new Set();
 const rows=records.map(r=>{
 if(typeof r.id!=='string'||!r.id.trim()||ids.has(r.id)||typeof r.person!=='string'||!r.person.trim()||!fields.has(r.field)||typeof r.value!=='string'||!r.value.trim()||!Number.isInteger(r.episode)||r.episode<1)throw Error('INVALID_STATE');
 ids.add(r.id);
 if(!r.source||typeof r.source.quote!=='string'||!r.source.quote.includes(r.value)||!memory.records.some(x=>x.path===r.source.path&&x.line===r.source.line&&x.text.includes(r.source.quote)))throw Error('MISSING_EVIDENCE');
 return JSON.parse(JSON.stringify(r));
 });
 return {head,rows,semantic:'UNVERIFIED',officialAdmission:false};
}
export function characterStateAt(index,{head,person,episode,field}){
 if(head!==index.head||!Number.isInteger(episode)||episode<1||!fields.has(field))throw Error('INVALID_QUERY');
 const rows=index.rows.filter(r=>r.person===person&&r.field===field&&r.episode<=episode);
 if(!rows.length)return {status:'UNKNOWN',evidence:[]};
 const latest=Math.max(...rows.map(r=>r.episode)),evidence=rows.filter(r=>r.episode===latest),values=[...new Set(evidence.map(r=>r.value))];
 return {status:values.length===1?'RECORDED':'CONFLICT',value:values.length===1?values[0]:null,evidence,semantic:'UNVERIFIED',officialAdmission:false};
}
