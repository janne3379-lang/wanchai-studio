import {transition} from './story-state.mjs';
export function generateCandidates(state,{links=[],tasks=[]}={}){
 const out=[];
 const emit=(actor,type,target,fields)=>{const event={id:JSON.stringify([state.history.length,actor.id,type,target]),actor:actor.id,type,target,...fields};try{transition(state,event);out.push(event);}catch(e){if(!['INVALID_TRANSITION','UNMET_PRECONDITION'].includes(e.message))throw e;}};
 for(const a of state.actors){
  if(a.energy<30&&!state.facts.includes('rested:'+a.id))emit(a,'rest',a.place,{add:['rested:'+a.id],emotion:'안정',cost:0});
  for(const l of links.filter(l=>l.from===a.place&&state.places.includes(l.to)&&l.to!==a.place))emit(a,'move',l.to,{destination:l.to,cost:5,requires:l.requires??[],add:['at:'+a.id+':'+l.to],remove:['at:'+a.id+':'+a.place]});
  for(const b of state.actors.filter(b=>b.id!==a.id&&b.place===a.place)){
   const fact='met:'+JSON.stringify([a.id,b.id].sort());
   if(!state.facts.includes(fact))emit(a,'meet',b.id,{add:[fact],cost:2});
  }
  for(const t of tasks.filter(t=>t.actor===a.id&&t.place===a.place&&state.goals.some(g=>g.actor===a.id&&g.fact===t.fact)&&!state.facts.includes(t.fact)&&(!t.handoff||(t.handoff.listener!==a.id&&state.actors.some(b=>b.id===t.handoff.listener&&b.place===a.place)&&(t.requires??[]).includes(t.handoff.sourceFact)))&&!(t.forbids??[]).some(f=>state.facts.includes(f))))emit(a,'task',t.fact,{requires:t.requires??[],add:[t.fact],remove:t.remove??[],cost:t.cost??5,...(t.handoff?{handoff:t.handoff}:{}),...(t.emotion&&['평온','긴장','불안','안도','기쁨','안정'].includes(t.emotion)&&Array.isArray(t.emotionRequires)&&t.emotionRequires.length&&t.emotionRequires.every(f=>(t.requires??[]).includes(f)&&state.facts.includes(f))?{emotion:t.emotion,emotionEvidence:t.emotionRequires}: {})});
 }
 return [...new Map(out.map(e=>[e.id,e])).values()];
}
