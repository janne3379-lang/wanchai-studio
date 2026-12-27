import {particle} from './korean-realizer.mjs';
export function composeScene(events,segments,paragraphs){
 const out=[],seen=new Map();
 for(const [i,e] of events.entries()){
  const s=segments[i],p=paragraphs[i];
  if(s.eventId!==e.id||p.eventId!==e.id)throw Error('EVENT_ALIGNMENT');
  let text=s.text;
  const topic=particle(e.actor,'topic')+' ';
  const mood=s.additions?.find(a=>a.kind==='emotion');
  if(mood&&text.startsWith(topic)){
   const ending=mood.text.slice(topic.length);
   if(text.endsWith('. '+ending)&&!text.includes('“'))text=text.slice(0,-ending.length-2)+'고 '+ending;
  }
  const prior=events[i-1];
  const causal=prior&&(e.causes??[]).includes(prior.id)&&(e.requires??[]).some(f=>prior.add?.includes(f));
  if(causal&&!text.includes('“')&&text.startsWith(topic)){
   const prefix=prior.actor===e.actor?'이어서 ':i%3===0?'그 작업을 마친 뒤, ':i%3===1?'뒤이어 ':'';
   text=prefix+text;
  }
  out.push({...s,text,sourceEventIds:[e.id],causalEvidence:causal?prior.id:null});
  seen.set(e.id,e);
 }
 return out;
}
