export function composeStoryScenes(scenes,{maxEvents=3}={}){
 if(!Number.isInteger(maxEvents)||maxEvents<1||maxEvents>8)throw Error('INVALID_SCENE_LIMIT');
 const groups=[];
 for(const scene of scenes){
  const group=groups.at(-1),prior=group?.events.at(-1);
  const linked=prior&&scene.event.causes?.includes(prior.id)&&scene.event.requires?.some(f=>prior.add?.includes(f));
  const safe=linked&&prior.type==='task'&&scene.event.type==='task'&&prior.place===scene.event.place&&scene.place===group.place;
  if(group&&safe&&group.events.length<maxEvents){
   group.events.push(scene.event);group.eventIds.push(scene.event.id);group.text+=' '+scene.text;
  }else groups.push({events:[scene.event],eventIds:[scene.event.id],place:scene.place,text:scene.text});
 }
 return groups;
}
