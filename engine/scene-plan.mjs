// Explicit scene planning; no invented events or inferred intent.
import {realizeStoryClause} from './clause-realizer.mjs';
export function planScene({head,memory,scene}){
 if(!/^[a-f0-9]{40}$/i.test(head)||memory.head!==head)throw Error('INVALID_BINDING');
 if(!scene||!Number.isInteger(scene.episode)||scene.episode<1||typeof scene.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(scene.date)||!Number.isFinite(Date.parse(scene.date))||new Date(scene.date).toISOString().slice(0,10)!==scene.date||typeof scene.place!=='string'||!scene.place.trim())throw Error('INVALID_SCENE');
 const evidence=s=>s&&typeof s.quote==='string'&&s.quote.trim()&&memory.records.some(r=>r.path===s.path&&r.line===s.line&&r.text.includes(s.quote));
 if(!evidence(scene.source)||!scene.source.quote.includes(scene.place))throw Error('MISSING_SCENE_EVIDENCE');
 if(!Array.isArray(scene.cast)||!scene.cast.length||new Set(scene.cast).size!==scene.cast.length||scene.cast.some(x=>typeof x!=='string'||!x.trim()))throw Error('INVALID_CAST');
 if(!Array.isArray(scene.beats)||!scene.beats.length||scene.beats.length>1000)throw Error('INVALID_BEATS');
 const ids=new Set();let last=-1;
 const beats=scene.beats.map(b=>{
 if(typeof b.id!=='string'||!b.id.trim()||ids.has(b.id)||!Number.isInteger(b.order)||b.order<=last||!scene.cast.includes(b.actor)||!['CANON_REFERENCE','PROPOSED'].includes(b.kind))throw Error('INVALID_BEAT');
 if(b.kind==='CANON_REFERENCE'&&!evidence(b.source))throw Error('MISSING_BEAT_EVIDENCE');
 if(b.kind==='PROPOSED'&&b.source!=null)throw Error('PROPOSAL_SOURCE_CONFLICT');
 if(!b.clause||b.clause.subject!==b.actor)throw Error('ACTOR_MISMATCH');
 for(const target of [b.clause.recipient,b.clause.partner])if(target!==undefined&&!scene.cast.includes(target))throw Error('UNKNOWN_CLAUSE_TARGET');
 const preview=realizeStoryClause(b.clause);
 ids.add(b.id);last=b.order;
 return {...JSON.parse(JSON.stringify(b)),preview};
 });
 return {head,episode:scene.episode,date:scene.date,place:scene.place,cast:[...scene.cast],beats,scope:'EXPLICIT_SCENE_PLAN_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
