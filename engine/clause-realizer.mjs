import {particle,realizeClause} from './korean-realizer.mjs';
import {realizeExtended,supportedFrames} from './korean-frames.mjs';

// Backwards-compatible explicit frames for events that affect another actor.
export function realizeStoryClause(c){
 if(c.recipient!==undefined&&c.partner!==undefined)throw Error('AMBIGUOUS_ARGUMENT_FRAME');
 if(c.recipient!==undefined){
  if(c.verb!=='건네다'||c.form!==undefined&&c.form!=='past'||c.recipient===c.subject)throw Error('INVALID_RECIPIENT_FRAME');
  if(c.topic!==undefined&&typeof c.topic!=='boolean')throw Error('INVALID_TOPIC');
  particle(c.recipient,'subject');
  return particle(c.subject,c.topic?'topic':'subject')+' '+c.recipient+'에게 '+particle(c.object,'object')+' 건넸다.';
 }
 if(c.partner!==undefined){
  if(c.verb!=='이야기하다'||c.partner===c.subject||c.form!==undefined&&c.form!=='past')throw Error('INVALID_PARTNER_FRAME');
  if(c.topic!==undefined&&typeof c.topic!=='boolean')throw Error('INVALID_TOPIC');
  particle(c.object,'object');
  return particle(c.subject,c.topic?'topic':'subject')+' '+particle(c.partner,'with')+' '+c.object+'에 대해 이야기했다.';
 }
 if(supportedFrames.includes(c.verb)){
  if(c.form!==undefined&&c.form!=='past')throw Error('UNSUPPORTED_VERB_FORM');
  return realizeExtended(c);
 }
 return realizeClause(c);
}
