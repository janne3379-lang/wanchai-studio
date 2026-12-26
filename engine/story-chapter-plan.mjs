import {pendingGoals} from './story-state.mjs';
import {generateCandidates} from './story-candidates.mjs';
import {rankCandidates} from './story-evaluation.mjs';
import {deriveBeats} from './story-beats.mjs';
import {deriveReactions} from './story-reactions.mjs';
export function planChapters(initial,{links=[],tasks=[],profiles=[],chapterCount=10,eventsPerChapter=8}={}){
 if(!Number.isInteger(chapterCount)||chapterCount<1||chapterCount>100||!Number.isInteger(eventsPerChapter)||eventsPerChapter<1||eventsPerChapter>100)throw Error('INVALID_PLAN_LIMIT');
 let state=structuredClone(initial);
 const chapters=[],used=new Set();
 let status='LIMIT_REACHED';
 for(let i=0;i<chapterCount;i++){
  const scenes=[];
  for(let j=0;j<eventsPerChapter;j++){
   if(!pendingGoals(state).length){status='GOALS_REACHED';break;}
   const ranked=rankCandidates(state,generateCandidates(state,{links,tasks}));
   const key=e=>JSON.stringify([e.actor,e.type,e.target]);
   const selected=ranked.find(x=>!used.has(key(x.event)));
   if(!selected){status='BLOCKED_NO_NOVEL_EVENT';break;}
   const result=deriveBeats(state,selected.event);
   const reactions=deriveReactions(result.beats,profiles);
   scenes.push({event:selected.event,evaluation:selected.reasons,paragraphs:result.beats.map(beat=>({purpose:beat.kind,beat,reactions:reactions.filter(r=>r.beatId===beat.id)}))});
   used.add(key(selected.event));state=result.state;
  }
  if(scenes.length)chapters.push({number:i+1,scenes});
  if(status!=='LIMIT_REACHED')break;
 }
 if(!pendingGoals(state).length)status='GOALS_REACHED';
 return {chapters,state,status,pending:pendingGoals(state),semantic:'UNVERIFIED',officialAdmission:false};
}
