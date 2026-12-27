import {pendingGoals,transition} from './story-state.mjs';
import {generateCandidates} from './story-candidates.mjs';
import {rankCandidates} from './story-evaluation.mjs';
export function searchStoryArc(initial,{links=[],tasks=[],maxEvents=100,maxStates=2000,strategy='ranked',preferences=[],disruptions=[]}={}){
 if(!Number.isInteger(maxEvents)||maxEvents<1||maxEvents>500||!Number.isInteger(maxStates)||maxStates<1||maxStates>20000)throw Error('INVALID_SEARCH_LIMIT');
 // Backward relevance closure: prerequisite tasks need not be declared final goals.
 const required=new Set(pendingGoals(initial).map(g=>g.fact));
 // Route prerequisites may be produced by tasks even when absent from final task dependencies.
 for(const link of links)for(const fact of link.requires??[])if(!initial.facts.includes(fact))required.add(fact);
 let changed=true;
 while(changed){changed=false;for(const t of tasks)if(required.has(t.fact))for(const fact of t.requires??[])if(!required.has(fact)){required.add(fact);changed=true;}}
 const obstacles=new Set(disruptions.map(d=>d.fact));
 for(const t of tasks)if(t.remove?.some(f=>obstacles.has(f)))required.add(t.fact);
 changed=true;while(changed){changed=false;for(const t of tasks)if(required.has(t.fact))for(const f of t.requires??[])if(!required.has(f)){required.add(f);changed=true;}}
 const relevant=tasks.filter(t=>required.has(t.fact));
 const candidateState=state=>({...state,goals:[...state.goals,...relevant.filter(t=>!state.goals.some(g=>g.actor===t.actor&&g.fact===t.fact)).map(t=>({actor:t.actor,fact:t.fact}))]});
 const key=e=>JSON.stringify([e.actor,e.type,e.target]);
 if(!['shortest','ranked'].includes(strategy))throw Error('INVALID_SEARCH_STRATEGY');
 for(const d of disruptions){if(typeof d.afterFact!=='string'||typeof d.fact!=='string'||!initial.actors.some(a=>a.id===d.actor)||!Array.isArray(d.remove)||!d.remove.every(f=>typeof f==='string')||!d.remove.length||!d.remove.every(f=>f!==d.fact)||!d.remove.includes(d.afterFact)||!d.label||typeof d.label!=='string')throw Error('INVALID_DISRUPTION');}
 const stack=[{state:structuredClone(initial),events:[],used:new Set()}];
 let explored=0,best=stack[0],limited=false;
 const seen=new Set();
 let cursor=0;
 const available=()=>strategy==='shortest'?cursor<stack.length:stack.length>0;
 while(available()&&explored<maxStates){
  const node=strategy==='shortest'?stack[cursor++]:stack.pop(),{state,events,used}=node;
  const signature=JSON.stringify([state.actors,state.facts.slice().sort(),[...used].sort(),state.history.filter(e=>e.disruption).map(e=>e.disruption.fact)]);
  if(seen.has(signature))continue;
  seen.add(signature);explored++;
  if(pendingGoals(state).length<pendingGoals(best.state).length)best=node;
  const disruption=disruptions.find(d=>state.facts.includes(d.afterFact)&&!state.history.some(e=>e.disruption?.fact===d.fact));
  if(disruption){
   if(events.length>=maxEvents){limited=true;continue;}
   const event={id:JSON.stringify([state.history.length,disruption.actor,'disruption',disruption.fact]),actor:disruption.actor,type:'disruption',target:disruption.fact,requires:[disruption.afterFact],add:[disruption.fact],remove:disruption.remove,cost:0,disruption,causes:state.history.filter(e=>e.add?.includes(disruption.afterFact)).slice(-1).map(e=>e.id)};
   const next=transition(state,event);
   stack.push({state:next,events:[...events,event],used:new Set([...used].filter(k=>!disruption.remove.includes(JSON.parse(k)[2])))});continue;
  }
  if(!pendingGoals(state).length)return report(node,'GOALS_REACHED');
  if(events.length>=maxEvents){limited=true;continue;}
  const ranked=rankCandidates(candidateState(state),generateCandidates(candidateState(state),{links,tasks:relevant}),{preferences}).filter(x=>(x.event.type==='move'||!used.has(key(x.event))));
  for(const {event,score,reasons} of (strategy==='shortest'?ranked:ranked.reverse())){
   const causes=(event.requires??[]).map(f=>state.history.findLast(e=>(e.add??[]).includes(f)||(e.remove??[]).includes(f))?.id).filter(Boolean);
   stack.push({state:transition(state,event),events:[...events,{...event,causes:[...new Set(causes)],score,characterBias:reasons.characterBias}],used:new Set(event.type==='move'?used:[...used,key(event)])});
  }
 }
 return report(best,available()||limited?'LIMIT_REACHED':'BLOCKED_NO_PLAN');
 function report(node,status){return {status,events:node.events,state:node.state,pending:pendingGoals(node.state),explored,strategy,semantic:'UNVERIFIED',officialAdmission:false};}
}
