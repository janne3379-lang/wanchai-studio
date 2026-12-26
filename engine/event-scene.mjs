import {generateEvents} from './event-generation.mjs';
import {planStoryWorld} from './story-planner.mjs';
export function expandEventScene(scene){
 if(scene.storyWorld){
  if(scene.eventPlan||scene.beats?.length)throw Error('AMBIGUOUS_SCENE_INPUT');
  if(!Array.isArray(scene.storyWorld.actors)||!Array.isArray(scene.cast)||scene.storyWorld.actors.length!==scene.cast.length||!scene.storyWorld.actors.every(a=>scene.cast.includes(a.id))||!scene.storyWorld.actors.some(a=>a.place===scene.place))throw Error('WORLD_SCENE_MISMATCH');
  const plan=planStoryWorld(scene.storyWorld,scene.searchLimits);
  if(plan.status!=='PROPOSED'||!plan.events.length)throw Object.assign(Error('STORY_PLAN_UNAVAILABLE'),{planStatus:plan.status});
  const beats=plan.events.map((event,order)=>({id:event.id,order,actor:event.actor,kind:'PROPOSED',clause:event.clause,causes:event.causes}));
  return {...scene,beats,generatedEvents:plan.events,finalStoryState:plan.finalState};
 }
 if(!scene.eventPlan)return scene;
 if(scene.beats?.length)throw Error('AMBIGUOUS_SCENE_INPUT');
 const plan=generateEvents(scene.eventPlan);
 if(plan.status!=='PROPOSED'||!plan.events.length)throw Error('EVENT_PLAN_UNAVAILABLE');
 const beats=plan.events.map((event,order)=>{
 const rule=scene.eventPlan.rules.find(r=>r.id===event.rule);
 if(!rule.clause||rule.clause.subject!==event.actor||!scene.cast.includes(event.actor))throw Error('EVENT_ACTOR_MISMATCH');
 return {id:event.id,order,actor:event.actor,kind:'PROPOSED',clause:rule.clause,causes:event.causes};
 });
 return {...scene,beats,generatedEvents:plan.events};
}

