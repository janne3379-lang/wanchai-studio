// Local symbolic planning. Proposals are not canon or semantic certification.
export function generateEvents({initial,goal,rules,maxDepth=8,maxStates=10000}){
 const valid=x=>Array.isArray(x)&&x.every(v=>typeof v==='string'&&v.trim())&&new Set(x).size===x.length;
 if(!valid(initial)||!valid(goal)||!goal.length||!Array.isArray(rules)||!Number.isInteger(maxDepth)||maxDepth<1||maxDepth>32||!Number.isInteger(maxStates)||maxStates<1||maxStates>100000)throw Error('INVALID_PLAN_INPUT');
 const ids=new Set();
 for(const r of rules){if(!r||typeof r.id!=='string'||!r.id.trim()||ids.has(r.id)||typeof r.actor!=='string'||!r.actor.trim()||!valid(r.requires)||!valid(r.add)||!valid(r.remove)||!r.add.length||r.add.some(x=>r.remove.includes(x)))throw Error('INVALID_RULE');ids.add(r.id);}
 const key=s=>JSON.stringify([...s].sort());
 const q=[{state:new Set(initial),events:[],used:new Set(),producer:new Map()}],seen=new Set([JSON.stringify([key(q[0].state),[]])]);
 for(let i=0;i<q.length;i++){
 const n=q[i];
 if(goal.every(x=>n.state.has(x)))return {status:'PROPOSED',events:n.events,final:[...n.state].sort(),officialAdmission:false,semantic:'UNVERIFIED'};
 if(n.events.length>=maxDepth)continue;
 for(const r of rules){
 if(n.used.has(r.id)||!r.requires.every(x=>n.state.has(x)))continue;
 const s=new Set(n.state),p=new Map(n.producer),id='event-'+(n.events.length+1);
 for(const x of r.remove){s.delete(x);p.delete(x);}
 for(const x of r.add){if(!s.has(x))p.set(x,id);s.add(x);}
 if(key(s)===key(n.state))continue;
 const used=new Set([...n.used,r.id]),k=JSON.stringify([key(s),[...used].sort()]);
 if(seen.has(k))continue;
 if(q.length>=maxStates)return {status:'SEARCH_LIMIT',events:[],officialAdmission:false};
 seen.add(k);
 const causes=[...new Set(r.requires.map(x=>n.producer.get(x)).filter(Boolean))];
 q.push({state:s,used,producer:p,events:[...n.events,{id,rule:r.id,actor:r.actor,causes,requires:[...r.requires],add:[...r.add],remove:[...r.remove],kind:'PROPOSED'}]});
 }
 }
 return {status:'NO_PLAN',events:[],officialAdmission:false};
}
