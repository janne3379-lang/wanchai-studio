const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export async function dialogueLedger(text,entries=[]){
 if(typeof text!=='string'||!text.trim()||!Array.isArray(entries))throw Error('INVALID_INPUT');
 const spans=[],chars=[...text];let start=-1,close=null,unbalanced=false;
 for(let i=0;i<chars.length;i++){
  const c=chars[i];
  if(start<0){if(c==='“'||c==='"'){start=i;close=c==='“'?'”':'"';}else if(c==='”')unbalanced=true;}
  else if(c===close){const quote=chars.slice(start,i+1).join('');spans.push({start,end:i+1,quote,sha256:await digest(quote)});start=-1;close=null;}
  else if(c==='“')unbalanced=true;
 }
 if(start>=0)unbalanced=true;
 const map=new Map(spans.map(s=>[s.start,s])),seen=new Set();
 for(const e of entries){
  const s=map.get(e.start);
  if(!s||seen.has(e.start)||e.end!==s.end||e.quote!==s.quote||e.sha256!==s.sha256)throw Error('INVALID_DIALOGUE_RECORD');
  seen.add(e.start);
  s.record={speaker:e.speaker??null,addressee:e.addressee??null,relationship:e.relationship??null,register:e.register??null,context:e.context??null,ending:e.ending??null};
  s.status=Object.values(s.record).every(v=>typeof v==='string'&&v.trim()&&v!=='UNKNOWN')?'METADATA_PRESENT_ONLY':'UNKNOWN';
 }
 for(const s of spans)if(!s.status)s.status='UNKNOWN';
 return {manuscriptSHA256:await digest(text),spans,total:spans.length,recorded:seen.size,missing:spans.length-seen.size,unknown:spans.filter(s=>s.status==='UNKNOWN').length,unbalanced,scope:'DOUBLE_QUOTED_CANDIDATES_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
