import {transition} from './story-state.mjs';
export function deriveBeats(state,event){
 const next=transition(state,event);
 const before=state.actors.find(a=>a.id===event.actor),after=next.actors.find(a=>a.id===event.actor);
 const beats=[];
 const emit=(kind,actor,data)=>beats.push({id:JSON.stringify([event.id,beats.length]),order:beats.length,eventId:event.id,kind,actor,...data});
 for(const fact of event.requires??[])emit('precondition',before.id,{fact});
 emit('action',before.id,{action:event.type??'event',target:event.target??null});
 if(before.place!==after.place)emit('movement',before.id,{from:before.place,to:after.place});
 if(before.energy!==after.energy)emit('energy',before.id,{from:before.energy,to:after.energy});
 if(before.emotion!==after.emotion)emit('emotion',before.id,{from:before.emotion,to:after.emotion});
 for(const fact of next.facts.filter(f=>!state.facts.includes(f)))emit('fact_added',before.id,{fact});
 for(const fact of state.facts.filter(f=>!next.facts.includes(f)))emit('fact_removed',before.id,{fact});
 if(event.type==='meet'){
  const other=state.actors.find(a=>a.id===event.target&&a.id!==before.id&&a.place===before.place);
  if(!other)throw Error('INVALID_MEETING');
  emit('reaction_opportunity',other.id,{toward:before.id,place:other.place,observedEmotion:other.emotion});
 }
 return {beats,state:next,semantic:'UNVERIFIED'};
}
