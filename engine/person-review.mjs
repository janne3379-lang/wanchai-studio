import {personnelAt} from './memory.mjs';
import {bindReview} from './review.mjs';
export async function reviewPersonnel({text,head,memory,index,episode,claims}){
 if(index.head!==head||memory.head!==head||!Array.isArray(claims))throw Error('INVALID_BINDING');
 const chars=[...text], findings=[], assessments=[],ids=new Set();
 for(const c of claims){
  if(!c.id||ids.has(c.id)||typeof c.name!=='string'||!c.name.trim()||!['rank','unit','appearance'].includes(c.field)||typeof c.value!=='string'||!c.value.trim()||!Number.isInteger(c.start)||!Number.isInteger(c.end)||c.start<0||c.end<=c.start||c.end>chars.length||chars.slice(c.start,c.end).join('')!==c.quote||!c.quote.includes(c.value)||!c.quote.includes(c.name))throw Error('INVALID_CLAIM');
  ids.add(c.id);
  const p=personnelAt(index,c.name,episode,head),field=p.fields?.[c.field];
  if(p.status!=='FOUND'||field?.status!=='RECORDED'){assessments.push({id:c.id,status:'UNKNOWN',reason:p.status==='FOUND'?(field?.status??'NO_APPEARANCE_INDEX'):p.status});continue;}
  const expected=field.evidence[0];
  if(expected.value===c.value){assessments.push({id:c.id,status:'RECORDED_VALUE_MATCH_ONLY'});continue;}
  assessments.push({id:c.id,status:'MISMATCH_CANDIDATE'});
  findings.push({id:c.id,axis:'RANK',start:c.start,end:c.end,quote:c.quote,path:expected.path,line:expected.line,sourceQuote:expected.quote,reason:c.field+': '+c.value+' != '+expected.value});
 }
 return {assessments,review:await bindReview({text,head,memory,findings}),scope:'EXPLICIT_CLAIMS_ONLY',officialAdmission:false};
}
