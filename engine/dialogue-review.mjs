import {bindReview} from './review.mjs';
export async function reviewDialogue({text,head,memory,episode,rules,claims}){
 if(memory.head!==head||!Number.isInteger(episode)||!Array.isArray(rules)||!Array.isArray(claims))throw Error('INVALID_CONTEXT');
 const records=new Map(memory.records.map(r=>[JSON.stringify([r.path,r.line]),r.text])),chars=[...text],ids=new Set(),findings=[],assessments=[];
 for(const r of rules){
  if(!r.id||ids.has(r.id)||!r.speaker||!r.addressee||!['RELATIONSHIP','REGISTER'].includes(r.axis)||!Number.isInteger(r.from)||!Number.isInteger(r.to)||r.from>r.to||typeof r.value!=='string'||!r.value.trim()||typeof r.sourceQuote!=='string'||!r.sourceQuote.includes(r.value)||!records.get(JSON.stringify([r.path,r.line]))?.includes(r.sourceQuote))throw Error('INVALID_RULE_EVIDENCE');
  ids.add(r.id);
 }
 ids.clear();
 for(const c of claims){
  if(!c.id||ids.has(c.id)||!c.speaker||!c.addressee||!['RELATIONSHIP','REGISTER'].includes(c.axis)||typeof c.value!=='string'||!c.value.trim()||!Number.isInteger(c.start)||!Number.isInteger(c.end)||c.start<0||c.end<=c.start||c.end>chars.length||chars.slice(c.start,c.end).join('')!==c.quote)throw Error('INVALID_CLAIM');
  ids.add(c.id);
  const matches=rules.filter(r=>r.speaker===c.speaker&&r.addressee===c.addressee&&r.axis===c.axis&&r.from<=episode&&episode<=r.to);
  if(!matches.length||new Set(matches.map(r=>r.value)).size!==1){assessments.push({id:c.id,status:'UNKNOWN'});continue;}
  const r=matches[0];
  if(r.value===c.value){assessments.push({id:c.id,status:'RECORDED_VALUE_MATCH_ONLY'});continue;}
  assessments.push({id:c.id,status:'MISMATCH_CANDIDATE'});
  findings.push({id:c.id,axis:c.axis,start:c.start,end:c.end,quote:c.quote,path:r.path,line:r.line,sourceQuote:r.sourceQuote,reason:c.value+' != '+r.value});
 }
 return {assessments,review:await bindReview({text,head,memory,findings}),scope:'EXPLICIT_DIALOGUE_CLAIMS_ONLY',officialAdmission:false};
}
