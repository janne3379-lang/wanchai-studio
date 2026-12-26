import {generateEvents} from './event-generation.mjs';
export function expandEventScene(scene){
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
