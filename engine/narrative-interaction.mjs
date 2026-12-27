import {transition} from './story-state.mjs';
import {particle} from './korean-realizer.mjs';
export function realizeInteractions(initial,events,paragraphs,{profiles=[],taskLabels={},taskActions={},reports=[],replaceReportedAction=false,characterResponse=false}={}){
 let state=initial;const segments=[],used=new Set();
 const moods={'안도':'안도했다.','긴장':'긴장했다.','기쁨':'기뻐했다.','불안':'불안해했다.'};
 for(const e of events){
  const before=state.actors.find(a=>a.id===e.actor),next=transition(state,e),after=next.actors.find(a=>a.id===e.actor);
  const p=paragraphs.find(p=>p.eventId===e.id);
  const additions=[];
  const mood=p.beats.find(b=>b.kind==='emotion'&&b.from!==b.to);
  if(mood&&moods[after.emotion]){
   const profile=profiles.find(x=>x.actor===e.actor);
   const variants={안도:'마음이 한결 놓였다.',긴장:'긴장감이 밀려왔다.',기쁨:'기쁜 마음이 들었다.',불안:'마음이 불안해졌다.'};
   const expressive=characterResponse&&profile?.temperament==='expressive';
   additions.push({kind:'emotion',actor:e.actor,text:expressive?(after.emotion==='안도'||after.emotion==='불안'?e.actor+'의 '+variants[after.emotion]:(after.emotion==='긴장'?e.actor+'에게 ':particle(e.actor,'topic')+' ')+variants[after.emotion]):particle(e.actor,'topic')+' '+moods[after.emotion],beatId:mood.id,eventId:e.id,temperament:profile?.temperament??null});
  }
  for(const r of reports.filter(r=>r.fact&&e.add?.includes(r.fact)&&e.type==='task'&&e.target===r.fact)){
   const listener=next.actors.find(a=>a.id===r.listener&&a.id!==e.actor&&a.place===after.place);
   const profile=profiles.find(x=>x.actor===e.actor);
   const label=taskLabels[r.fact],action=taskActions[r.fact];
   if(!listener||!profile||!label||!['확인','정리','점검','완료'].includes(action)||!next.facts.includes(r.fact))continue;
   const formal=profile.register==='formal'||profile.relationships?.find(x=>x.actor===listener.id)?.kind!=='peer';
   const endings={확인:['확인했습니다.','확인했어.'],정리:['정리했습니다.','정리했어.'],점검:['점검했습니다.','점검했어.'],완료:['마쳤습니다.','마쳤어.']};
   const line=particle(label,'object')+' '+endings[action][formal?0:1];
   const key=JSON.stringify([e.actor,listener.id,r.fact]);if(used.has(key))continue;used.add(key);
   const actionBeat=p.beats.find(b=>b.kind==='action'&&b.action==='task'&&b.target===r.fact);
   const style=characterResponse&&profile.temperament==='expressive'?'quote-first':'speaker-first';
   additions.push({kind:'report',style,sourceBeatIds:actionBeat?[actionBeat.id]:[],actor:e.actor,listener:listener.id,fact:r.fact,eventId:e.id,register:formal?'formal':'casual',text:style==='quote-first'?'“'+line+'” '+particle(e.actor,'subject')+' '+listener.id+'에게 말했다.':particle(e.actor,'topic')+' '+listener.id+'에게 말했다. “'+line+'”'});
  }
  // Replace the generic emotion sentence only when its exact beat is represented.
  const replaced=new Set(additions.filter(a=>a.kind==='emotion').map(a=>a.beatId));
  if(replaceReportedAction)for(const a of additions.filter(a=>a.kind==='report'))for(const id of a.sourceBeatIds)replaced.add(id);
  const base=p.sentences.filter(s=>!replaced.has(s.beatId)).map(s=>s.text).join(' ');
  segments.push({eventId:e.id,additions,replacedBeatIds:[...replaced],text:[base,...additions.map(a=>a.text)].filter(Boolean).join(' ')});
  state=next;
 }
 return {segments,state,text:segments.map(s=>s.text).join('\n\n')};
}
