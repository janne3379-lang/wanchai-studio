import {transition,pendingGoals} from './story-state.mjs';
export function rankCandidates(state,candidates,{preferences=[]}={}){
 const before=pendingGoals(state);
 const ranked=[];
 for(const event of candidates){
  let next;try{next=transition(state,event);}catch(e){if(['INVALID_EVENT','UNKNOWN_ACTOR','UNMET_PRECONDITION','INVALID_TRANSITION'].includes(e.message))continue;throw e;}
  const actor=state.actors.find(a=>a.id===event.actor);
  const progress=before.length-pendingGoals(next).length;
  const last=state.history.at(-1);
  const causal=(event.requires??[]).filter(f=>(last?.add??[]).includes(f)).length;
  const repeat=state.history.slice(-8).filter(e=>e.actor===event.actor&&e.type===event.type&&e.target===event.target).length;
  const urgency=event.type==='rest'&&actor.energy<30?15:0;
  const cost=event.cost??0;
  const preference=preferences.find(p=>p.actor===event.actor&&p.target===event.target&&event.type==='task');
  const characterBias=Number.isFinite(preference?.weight)?Math.max(-6,Math.min(6,preference.weight)):0;
  const score=progress*30+causal*8+urgency-repeat*12-cost+characterBias;
  ranked.push({event,score,reasons:{progress,causal,urgency,repeat,cost,characterBias}});
 }
 return ranked.sort((a,b)=>b.score-a.score||(a.event.id<b.event.id?-1:a.event.id>b.event.id?1:0));
}
export function chooseCandidate(state,candidates){return rankCandidates(state,candidates)[0]??null;}
