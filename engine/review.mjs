export const AXES=Object.freeze(['APPEARANCE','RELATIONSHIP','REGISTER','RANK','TIMELINE','PLOT']);
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export async function bindReview({text,head,memory,findings}){
 if(typeof text!=='string'||!text.trim()||! /^[a-f0-9]{40}$/i.test(head)||memory.head!==head||!Array.isArray(findings))throw Error('INVALID_BINDING');
 const chars=[...text],ids=new Set(),records=new Map(memory.records.map(r=>[JSON.stringify([r.path,r.line]),r.text]));
 const bound=[];
 for(const f of findings){
  if(!f.id||ids.has(f.id)||!AXES.includes(f.axis)||!Number.isInteger(f.start)||!Number.isInteger(f.end)||f.start<0||f.end<=f.start||f.end>chars.length||typeof f.quote!=='string'||chars.slice(f.start,f.end).join('')!==f.quote||typeof f.reason!=='string'||!f.reason.trim())throw Error('INVALID_FINDING');
  ids.add(f.id);
  const source=records.get(JSON.stringify([f.path,f.line]));
  if(typeof f.sourceQuote!=='string'||!f.sourceQuote.trim()||!source?.includes(f.sourceQuote))throw Error('UNSUPPORTED_SOURCE');
  bound.push({...f,quoteSHA256:await sha(f.quote),sourceSHA256:await sha(source),status:'CANDIDATE_UNVERIFIED'});
 }
 return {head,manuscriptSHA256:await sha(text),findings:bound,axes:AXES.map(axis=>({axis,status:'UNKNOWN'})),semantic:'UNVERIFIED',officialAdmission:false};
}
export async function verifyReview(report,text,head){
 if(report.head!==head||report.manuscriptSHA256!==await sha(text))throw Error('STALE_REVIEW');
 return {status:'BINDING_MATCH_ONLY',officialAdmission:false};
}
