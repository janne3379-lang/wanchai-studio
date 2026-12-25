import {bindReview} from './review.mjs';
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export async function reviewEvents({text,head,memory,sceneDate,events,claims}){
 if(memory.head!==head||!date(sceneDate)||!Array.isArray(events)||!Array.isArray(claims))throw Error('INVALID_CONTEXT');
 const records=new Map(memory.records.map(r=>[JSON.stringify([r.path,r.line]),r.text])),chars=[...text],findings=[],assessments=[],ids=new Set();
 for(const e of events){
  if(!e.id||!date(e.date)||!['CONFIRMED','HEARSAY','HYPOTHESIS','UNKNOWN'].includes(e.status)||typeof e.sourceQuote!=='string'||!e.sourceQuote.trim()||!records.get(JSON.stringify([e.path,e.line]))?.includes(e.sourceQuote))throw Error('INVALID_EVENT');
 }
 for(const c of claims){
  if(!c.id||ids.has(c.id)||!c.eventId||!date(c.date)||!['CURRENT','FLASHBACK','HEARSAY','HYPOTHESIS','UNKNOWN'].includes(c.mode)||!Number.isInteger(c.start)||!Number.isInteger(c.end)||c.start<0||c.end<=c.start||c.end>chars.length||chars.slice(c.start,c.end).join('')!==c.quote)throw Error('INVALID_CLAIM');
  ids.add(c.id);
  const matches=events.filter(e=>e.id===c.eventId);
  if(matches.length!==1||matches[0].status!=='CONFIRMED'||!['CURRENT','FLASHBACK'].includes(c.mode)){assessments.push({id:c.id,status:'UNKNOWN'});continue;}
  const e=matches[0],reasons=[];
  if(c.date!==e.date)reasons.push('EVENT_DATE_MISMATCH');
  if(e.date>sceneDate)reasons.push('FUTURE_EVENT');
  if(c.mode==='CURRENT'&&e.date!==sceneDate)reasons.push('CURRENT_DATE_MISMATCH');
  if(c.mode==='FLASHBACK'&&e.date>=sceneDate)reasons.push('FLASHBACK_DATE_MISMATCH');
  assessments.push({id:c.id,status:reasons.length?'MISMATCH_CANDIDATE':'RECORDED_VALUE_MATCH_ONLY',reasons});
  if(reasons.length)findings.push({id:c.id,axis:'TIMELINE',start:c.start,end:c.end,quote:c.quote,path:e.path,line:e.line,sourceQuote:e.sourceQuote,reason:reasons.join(',')});
 }
 return {assessments,review:await bindReview({text,head,memory,findings}),scope:'EXPLICIT_EVENT_CLAIMS_ONLY',officialAdmission:false};
}
