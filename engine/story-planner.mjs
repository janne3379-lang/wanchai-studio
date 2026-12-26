// Original bounded symbolic planning, not a learned language model.
// User supplies world entities and desired outcomes, never the sequence of actions.
import {createStoryState,transition,pendingGoals} from './story-state.mjs';
import {realizeStoryClause} from './clause-realizer.mjs';

const str=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&!/[\r\n]/.test(x);
const fact=(...args)=>JSON.stringify(args);
const at=(a,p)=>fact('at',a,p);
const held=(a,i)=>fact('held',a,i);
const loose=(i,p)=>fact('loose',i,p);
const known=(a,i)=>fact('known',a,i);
const unique=xs=>new Set(xs).size===xs.length;
const capabilities=['move','collect','transfer','read','share'];
const requireValid=(value,code)=>{if(!value)throw Error(code);};

function normalize(world){
 const {actors,places,items,routes,goals}=world??{};
 requireValid(Array.isArray(actors)&&actors.length>0&&actors.length<=10&&Array.isArray(places)&&places.length>0&&places.length<=16&&places.every(str)&&unique(places),'INVALID_WORLD');
 requireValid(Array.isArray(items)&&items.length>0&&items.length<=16&&Array.isArray(routes)&&Array.isArray(goals)&&goals.length>0&&goals.length<=16,'INVALID_WORLD');
 const actorIds=actors.map(a=>a?.id),itemIds=items.map(i=>i?.id);
 requireValid(actorIds.every(str)&&unique(actorIds)&&itemIds.every(str)&&unique(itemIds),'INVALID_ENTITY');
 for(const a of actors)requireValid(Array.isArray(a.capabilities)&&unique(a.capabilities)&&a.capabilities.every(c=>capabilities.includes(c)),'INVALID_CAPABILITIES');
 const facts=actors.map(a=>at(a.id,a.place));
 for(const i of items){
  requireValid((actorIds.includes(i.holder)&&i.place===undefined)||(places.includes(i.place)&&i.holder===undefined),'INVALID_ITEM_LOCATION');
  requireValid(Array.isArray(i.knownBy??[])&&unique(i.knownBy??[])&&(i.knownBy??[]).every(a=>actorIds.includes(a)),'INVALID_KNOWLEDGE');
  facts.push(i.holder===undefined?loose(i.id,i.place):held(i.holder,i.id));
  for(const a of i.knownBy??[])facts.push(known(a,i.id));
 }
 for(const r of routes)requireValid(r&&places.includes(r.from)&&places.includes(r.to)&&r.from!==r.to&&Number.isInteger(r.cost)&&r.cost>0&&r.cost<=100,'INVALID_ROUTE');
 requireValid(unique(routes.map(r=>fact(r.from,r.to))),'DUPLICATE_ROUTE');
 const targets=goals.map(g=>{
  requireValid(g&&actorIds.includes(g.actor),'INVALID_GOAL');
  if(g.type==='at'){requireValid(places.includes(g.place),'INVALID_GOAL');return {actor:g.actor,fact:at(g.actor,g.place)};}
  requireValid(itemIds.includes(g.item)&&['holder','known'].includes(g.type),'INVALID_GOAL');
  return {actor:g.actor,fact:g.type==='holder'?held(g.actor,g.item):known(g.actor,g.item)};
 });
 requireValid(unique(targets.map(g=>g.fact)),'DUPLICATE_GOAL');
 return {state:createStoryState({actors,places,goals:targets,facts}),items,routes};
}
function candidates(s,items,routes){
 const out=[],has=f=>s.facts.includes(f),can=(a,c)=>a.capabilities.includes(c);
 const add=(a,type,requires,adds,removes,cost,clause,extra={})=>{
  if(a.energy<cost||!requires.every(has)||adds.every(has))return;
  // Causal predecessors come from actual fact production, not adjacency.
  const causes=[...new Set(requires.map(f=>s.history.findLast(e=>e.add.includes(f))?.id).filter(Boolean))];
  out.push({id:'event-'+(s.history.length+1),type,actor:a.id,kind:'PROPOSED',requires,add:adds,remove:removes,cost,causes,clause,...extra});
 };
 for(const a of s.actors){
  const here=at(a.id,a.place);
  if(can(a,'move'))for(const r of routes)if(r.from===a.place)add(a,'move',[here],[at(a.id,r.to)],[here],r.cost,{subject:a.id,object:r.to,verb:'이동하다'},{destination:r.to});
  for(const i of items){
   const possession=held(a.id,i.id),knowledge=known(a.id,i.id),onSite=loose(i.id,a.place);
   if(can(a,'collect'))add(a,'collect',[here,onSite],[possession],[onSite],1,{subject:a.id,object:i.id,verb:'챙기다'});
   if(can(a,'read'))add(a,'read',[here,possession],[knowledge],[],1,{subject:a.id,object:i.id,verb:'읽다'});
   for(const b of s.actors)if(b.id!==a.id&&b.place===a.place){
    const together=at(b.id,b.place);
    if(can(a,'transfer'))add(a,'transfer',[here,together,possession],[held(b.id,i.id)],[possession],1,{subject:a.id,object:i.id,recipient:b.id,verb:'건네다'});
    if(can(a,'share'))add(a,'share',[here,together,knowledge],[known(b.id,i.id)],[],1,{subject:a.id,object:i.id,partner:b.id,verb:'이야기하다'});
   }
  }
 }
 return out;
}
const key=s=>JSON.stringify([s.facts.slice().sort(),s.actors.map(a=>[a.id,a.energy,a.emotion])]);
export function planStoryWorld(world,{maxDepth=12,maxStates=10000}={}){
 requireValid(Number.isInteger(maxDepth)&&maxDepth>=1&&maxDepth<=32&&Number.isInteger(maxStates)&&maxStates>=1&&maxStates<=100000,'INVALID_SEARCH_LIMIT');
 const {state,items,routes}=normalize(world);
 // Validate the labels before searching; never silently invent a pronunciation.
 for(const a of state.actors)realizeStoryClause({subject:a.id,verb:'앉다'});
 for(const p of state.places)realizeStoryClause({subject:state.actors[0].id,object:p,verb:'이동하다'});
 for(const i of items)realizeStoryClause({subject:state.actors[0].id,object:i.id,verb:'읽다'});
 const q=[state],seen=new Set([key(state)]);let depthLimited=false;
 const blocked=status=>({status,events:[],visited:seen.size,semantic:'UNVERIFIED',officialAdmission:false});
 for(let cursor=0;cursor<q.length;cursor++){
  const s=q[cursor];
  if(!pendingGoals(s).length)return {status:'PROPOSED',events:s.history,finalState:s,visited:seen.size,semantic:'UNVERIFIED',officialAdmission:false};
  if(s.history.length>=maxDepth){depthLimited=true;continue;}
  for(const event of candidates(s,items,routes)){
   const n=transition(s,event),k=key(n);if(seen.has(k))continue;
   if(seen.size>=maxStates)return blocked('SEARCH_LIMIT');
   seen.add(k);q.push(n);
  }
 }
 return blocked(depthLimited?'DEPTH_LIMIT':'NO_PLAN');
}
