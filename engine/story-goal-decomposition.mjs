export function decomposeStoryGoals(state){
 const tasks=[],goals=[],taskLabels={},taskActions={},unsupported=[];
 for(const g of state.goals){
  const actor=state.actors.find(a=>a.id===g.actor);
  if(!actor||!/(귀환|복귀|귀가) 준비$/.test(g.fact)){unsupported.push(g);continue;}
  const prefix=JSON.stringify([g.actor,g.fact]);
  const steps=[['확인','귀환 일정'],['정리','개인 소지품'],['점검','귀환 준비 상태']];
  let requires=[];
  for(const [id,label] of steps){
   const fact=prefix+':'+id;
   goals.push({actor:g.actor,fact});
   tasks.push({actor:g.actor,place:actor.place,fact,requires,cost:1});
   taskLabels[fact]=label;
   taskActions[fact]=id;
   requires=[fact];
  }
  tasks.push({actor:g.actor,place:actor.place,fact:g.fact,requires,cost:1});
  taskLabels[g.fact]='귀환 준비';
  taskActions[g.fact]='완료';
 }
 return {tasks,goals,taskLabels,taskActions,unsupported,status:'PROPOSED',semantic:'UNVERIFIED',officialAdmission:false};
}
