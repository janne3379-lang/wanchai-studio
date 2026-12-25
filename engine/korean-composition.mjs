import {realizeClause} from './korean-realizer.mjs';
import {realizeExtended,supportedFrames} from './korean-frames.mjs';
const render=c=>supportedFrames.includes(c.verb)?realizeExtended(c):realizeClause(c);
const modifiers=new Set(['조용히','천천히','조심스럽게','잠시','다시']);
export function composeSentence({first,second,relation='SEQUENCE',modifier}){
 if(!first||!second||!['SEQUENCE','CONTRAST','CAUSE_DECLARED'].includes(relation))throw Error('INVALID_COMPOSITION');
 if(modifier!==undefined&&!modifiers.has(modifier))throw Error('UNSUPPORTED_MODIFIER');
 const a=render(first),b=render(second);
 if(!a.endsWith('다.')||!b.endsWith('다.'))throw Error('UNSUPPORTED_ENDING');
 const connector={SEQUENCE:'고, ',CONTRAST:'지만, ',CAUSE_DECLARED:'기에, '}[relation];
 if((first.form??'past')!=='past'||(second.form??'past')!=='past')throw Error('PAST_ONLY');
 return {text:a.slice(0,-2)+connector+(modifier?modifier+' ':'')+b,relation,scope:'CALLER_DECLARED_RELATION_AND_MODIFIER',semantic:'UNVERIFIED',officialAdmission:false};
}
export function describe({subject,kind,state}){
 const states={BACKGROUND:['조용했다','어두웠다','밝았다','한산했다'],EMOTION:['긴장했다','안도했다','당황했다','망설였다']};
 if(!Object.hasOwn(states,kind)||!states[kind].includes(state))throw Error('UNSUPPORTED_DESCRIPTION');
 if(typeof subject!=='string'||!subject.trim()||subject!==subject.trim()||/[\r\n]/.test(subject))throw Error('INVALID_SUBJECT');
 return {text:particle(subject,'topic')+' '+state+'.',scope:'CALLER_DECLARED_STATE_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
import {particle} from './korean-realizer.mjs';
