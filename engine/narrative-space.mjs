import {particle} from './korean-realizer.mjs';
import {transition} from './story-state.mjs';
// Environmental facts are structured inputs, not generated assertions.
export function describeSpace(initial,events,paragraphs,features={}){
 let state=initial;const seen=new Set(),out=[];
 for(const event of events){
  const before=state.actors.find(a=>a.id===event.actor);
  const next=transition(state,event);
  const after=next.actors.find(a=>a.id===event.actor);
  const p=paragraphs.find(p=>p.eventId===event.id);
  if(!p)throw Error('MISSING_EVENT_PARAGRAPH');
  const descriptions=[];
  const key=after.place;
  if(!seen.has(key)){
   seen.add(key);
   for(const f of features[key]??[]){
    if(typeof f.object!=='string'||!f.object.trim()||!['있다','놓여 있다','걸려 있다'].includes(f.relation)||!state.facts.includes(f.fact))continue;
    const position=typeof f.position==='string'&&f.position.trim()?f.position+'에 ':key+'에 ';
    const endings={'있다':'있었다.','놓여 있다':'놓여 있었다.','걸려 있다':'걸려 있었다.'};
    descriptions.push({text:position+particle(f.object,'subject')+' '+endings[f.relation],fact:f.fact,place:key,eventId:event.id});
   }
  }
  out.push({eventId:event.id,actor:event.actor,from:before.place,to:after.place,text:p.text,descriptions});
  state=next;
 }
 return {segments:out,state,text:out.map(s=>[s.text,...s.descriptions.map(d=>d.text)].join(' ')).join('\n\n')};
}
