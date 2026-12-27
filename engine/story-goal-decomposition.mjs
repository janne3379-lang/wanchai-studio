const recipes=[
 {match:/(귀환|복귀|귀가) 준비$/,steps:m=>[['확인',m[1]+' 일정'],['정리','개인 소지품'],['점검',m[1]+' 준비 상태']],final:m=>m.input},
 {match:/^(.+) 인수인계 준비$/,steps:m=>[['확인',m[1]+' 인수인계 대상'],['정리',m[1]+' 관련 자료'],['점검',m[1]+' 인수인계 목록']],final:m=>m[0]},
 {match:/^(.+) 회의 준비$/,steps:m=>[['확인',m[1]+' 회의 일정'],['정리',m[1]+' 회의 자료'],['점검',m[1]+' 회의 준비 상태']],final:m=>m[0]},
 {match:/^(.+) 점검 준비$/,steps:m=>[['확인',m[1]+' 점검 범위'],['정리',m[1]+' 점검 목록'],['점검',m[1]+' 점검 준비 상태']],final:m=>m[0]},
 {match:/^(.+) 보고 준비$/,steps:m=>[['확인',m[1]+' 보고 대상'],['정리',m[1]+' 관련 기록'],['점검',m[1]+' 보고 자료']],final:m=>m[0]}
];
export function decomposeStoryGoals(state,{dependencies=[],requireHandoffs=false}={}){
 const tasks=[],goals=[],taskLabels={},taskActions={},unsupported=[],plans=[],handoffs=[];
 const known=new Set(state.goals.map(g=>g.fact));
 const edges=new Map();
 for(const d of dependencies){
  if(!known.has(d.goal)||!Array.isArray(d.requires)||!d.requires.every(f=>typeof f==='string'&&(known.has(f)||state.facts.includes(f))))throw Error('INVALID_GOAL_DEPENDENCY');
  edges.set(d.goal,[...new Set([...(edges.get(d.goal)??[]),...d.requires])]);
 }
 const active=new Set(),done=new Set();
 function visit(f){if(state.facts.includes(f)||done.has(f))return;if(active.has(f))throw Error('CYCLIC_GOAL_DEPENDENCY');active.add(f);for(const r of edges.get(f)??[])visit(r);active.delete(f);done.add(f);}
 for(const f of known)visit(f);
 for(const g of state.goals){
  if(state.facts.includes(g.fact))continue;
  const actor=state.actors.find(a=>a.id===g.actor);
  const recipe=recipes.find(r=>r.match.test(g.fact));
  if(!actor||!recipe){unsupported.push(g);continue;}
  const match=g.fact.match(recipe.match),prefix=JSON.stringify([g.actor,g.fact]);
  const steps=recipe.steps(match);
  let requires=[...(edges.get(g.fact)??[])];
  if(requireHandoffs)requires=requires.map(f=>{
   const sender=state.goals.find(x=>x.fact===f)?.actor;
   if(!sender||sender===g.actor)return f;
   const fact='handoff:'+JSON.stringify([sender,g.actor,f]);
   if(!handoffs.some(h=>h.fact===fact)){
    handoffs.push({fact,sender,listener:g.actor,sourceFact:f});
    goals.push({actor:sender,fact});
    tasks.push({actor:sender,place:actor.place,fact,requires:[f],cost:1,handoff:{listener:g.actor,sourceFact:f}});
    taskLabels[fact]=f+' 완료 소식';taskActions[fact]='전달';
   }
   return fact;
  });
  const generated=[];
  for(const [id,label] of steps){
   const fact=prefix+':'+id;
   goals.push({actor:g.actor,fact});
   tasks.push({actor:g.actor,place:actor.place,fact,requires,cost:1});
   taskLabels[fact]=label;taskActions[fact]=id;generated.push(fact);
   requires=[fact];
  }
  tasks.push({actor:g.actor,place:actor.place,fact:g.fact,requires,cost:1});
  taskLabels[g.fact]=recipe.final(match);taskActions[g.fact]='완료';
  plans.push({actor:g.actor,goal:g.fact,steps:generated,requires:edges.get(g.fact)??[],origin:'BOUNDED_RECIPE',semantic:'UNVERIFIED'});
 }
 return {tasks,goals,taskLabels,taskActions,unsupported,plans,handoffs,status:'PROPOSED',semantic:'UNVERIFIED',officialAdmission:false};
}
