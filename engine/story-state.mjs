const str=s=>typeof s==='string'&&s.trim().length>0;
export function createStoryState({actors,places,goals=[],facts=[]}){
 if(!Array.isArray(actors)||!actors.length||!Array.isArray(places)||!places.length||!places.every(str)||new Set(places).size!==places.length||!Array.isArray(goals)||!Array.isArray(facts)||!facts.every(str))throw Error('INVALID_WORLD');
 const ids=new Set();
 for(const a of actors){if(!str(a.id)||ids.has(a.id)||!places.includes(a.place)||!Number.isFinite(a.energy)||a.energy<0||a.energy>100||!str(a.emotion))throw Error('INVALID_ACTOR');ids.add(a.id);}
 for(const g of goals)if(!ids.has(g.actor)||!str(g.fact))throw Error('INVALID_GOAL');
 return structuredClone({actors,places,goals,facts:[...new Set(facts)],history:[]});
}
export function transition(state,event){
 if(!str(event.id)||state.history.some(e=>e.id===event.id))throw Error('INVALID_EVENT');
 const a=state.actors.find(a=>a.id===event.actor);
 if(!a)throw Error('UNKNOWN_ACTOR');
 const {requires=[],add=[],remove=[],destination=a.place,cost=0,emotion=a.emotion}=event;
 if(![requires,add,remove].every(v=>Array.isArray(v)&&v.every(str))||!requires.every(f=>state.facts.includes(f)))throw Error('UNMET_PRECONDITION');
 if(!state.places.includes(destination)||!Number.isFinite(cost)||cost<0||cost>a.energy||!str(emotion))throw Error('INVALID_TRANSITION');
 const next=structuredClone(state),actor=next.actors.find(x=>x.id===a.id);
 Object.assign(actor,{place:destination,energy:a.energy-cost,emotion});
 next.facts=[...new Set([...next.facts.filter(f=>!remove.includes(f)),...add])];
 next.history.push(structuredClone(event));
 return next;
}
export function pendingGoals(state){return state.goals.filter(g=>!state.facts.includes(g.fact));}
