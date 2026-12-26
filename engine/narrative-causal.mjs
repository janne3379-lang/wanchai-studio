import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createStoryState,transition} from './story-state.mjs';
import {searchStoryArc} from './story-arc-search.mjs';
import {deriveReactions} from './story-reactions.mjs';
import {deriveBeats} from './story-beats.mjs';
import {realizeStoryParagraph} from './story-paragraph.mjs';
export function realizeCausalArc(initial,events,options={}){
 let state=initial;const output=[],seen=new Map(),reactionHistory=[];
 for(const event of events){
  const {beats,state:next}=deriveBeats(state,event);
  const reactions=deriveReactions(beats,options.profiles??[],{history:reactionHistory}).filter(r=>r.intent!=='acknowledge');
  reactionHistory.push(...reactions);
  const p=realizeStoryParagraph({paragraphs:beats.map(beat=>({beat,reactions:reactions.filter(r=>r.beatId===beat.id)}))},options);
  const previous=output.at(-1);
  const evidence=(event.causes??[]).filter(id=>seen.has(id)&&(event.requires??[]).some(f=>(seen.get(id).add??[]).includes(f)&&state.facts.includes(f)));
  // Prerequisite evidence licenses temporal sequence, not psychological motive or sufficient causation.
  const direct=previous&&evidence.includes(previous.eventId);
  const text=direct&&p.text?'그 뒤 '+p.text:p.text;
  output.push({...p,reactions,beats,text,eventId:event.id,actor:event.actor,evidence,relation:direct?'PREREQUISITE_SEQUENCE':'SEQUENCE'});
  seen.set(event.id,event);state=next;
 }
 return {paragraphs:output,state,semantic:'UNVERIFIED',officialAdmission:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const initial=createStoryState({actors:[{id:'나즈나',place:'완차이서',energy:100,emotion:'평온'}],places:['완차이서'],goals:[{actor:'나즈나',fact:'done'}]});
const tasks=[{actor:'나즈나',place:'완차이서',fact:'list',cost:1},{actor:'나즈나',place:'완차이서',fact:'bag',requires:['list'],cost:1},{actor:'나즈나',place:'완차이서',fact:'done',requires:['bag'],cost:1}];
const plan=searchStoryArc(initial,{tasks:tasks.slice(0,2).concat(tasks[2])});
// Candidate generation requires pending goals for each task.
const expanded=createStoryState({...initial,goals:tasks.map(t=>({actor:t.actor,fact:t.fact}))});
const arc=searchStoryArc(expanded,{tasks});
const options={taskLabels:{list:'명단',bag:'가방',done:'준비'},taskActions:{list:'확인',bag:'정리',done:'완료'}};
const out=realizeCausalArc(expanded,arc.events,options);
const forged=realizeCausalArc(expanded,arc.events.map((e,i)=>i===1?{...e,causes:['nonexistent']}:e),options);
const checks={goal:arc.status==='GOALS_REACHED',three:out.paragraphs.length===3,trace:out.paragraphs.every(p=>p.sentences.length&&p.sentences.every(s=>s.sourceBeatIds.length)),order:out.paragraphs.map(p=>p.eventId).join('|')===arc.events.map(e=>e.id).join('|'),linked:out.paragraphs.slice(1).every(p=>p.relation==='PREREQUISITE_SEQUENCE'&&p.text.startsWith('그 뒤 ')),forged:forged.paragraphs[1]?.relation==='SEQUENCE',noInventedMotive:out.paragraphs.every(p=>!p.text.includes('때문에')),state:out.state.facts.includes('done')};
console.log('CAUSAL_REPORT '+JSON.stringify({checks,text:out.paragraphs.map(p=>p.text).join(' '),semantic:'UNVERIFIED'}));
assert.ok(Object.values(checks).every(Boolean));

}
