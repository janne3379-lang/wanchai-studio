import {transition} from './story-state.mjs';
import {particle} from './korean-realizer.mjs';
export function realizeObservations(initial,events,segments,{observations=[],results=[]}={}){
 let state=initial;const seen=new Set(),out=[];
 for(const [i,e] of events.entries()){
  const s=segments[i];if(s.eventId!==e.id)throw Error('EVENT_ALIGNMENT');
  const actor=state.actors.find(a=>a.id===e.actor),next=transition(state,e),additions=[];
  for(const o of observations){
   if(o.eventId!==e.id||o.actor!==e.actor||o.place!==actor.place||!state.facts.includes(o.fact)||!o.object||!o.property||seen.has(o.fact))continue;
   if(!['열려 있었다','닫혀 있었다','비어 있었다','젖어 있었다','꺼져 있었다','켜져 있었다'].includes(o.property))continue;
   additions.push({kind:'observation',fact:o.fact,eventId:e.id,text:particle(o.object,'subject')+' '+o.property+'.'});seen.add(o.fact);
  }
  for(const r of results){
   if(r.eventId!==e.id||!e.add?.includes(r.fact)||state.facts.includes(r.fact)||!next.facts.includes(r.fact)||seen.has(r.fact)||!r.object)continue;
   if(!['열렸다','닫혔다','정리되었다','복구되었다','완료되었다'].includes(r.property))continue;
   if(r.redundantWithAction===true){seen.add(r.fact);continue;}
   additions.push({kind:'result',fact:r.fact,eventId:e.id,text:particle(r.object,'subject')+' '+r.property+'.'});seen.add(r.fact);
  }
  out.push({...s,expansions:additions,text:[...additions.filter(a=>a.kind==='observation').map(a=>a.text),s.text,...additions.filter(a=>a.kind==='result').map(a=>a.text)].join(' ')});
  state=next;
 }
 return {segments:out,state,text:out.map(s=>s.text).join('\n\n')};
}
