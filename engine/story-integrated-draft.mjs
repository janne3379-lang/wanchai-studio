import {retrieveEventContext} from './story-corpus-context.mjs';
import {decomposeStoryGoals} from './story-goal-decomposition.mjs';
import {buildCanonState} from './canon-story-state.mjs';
import {searchStoryArc} from './story-arc-search.mjs';
import {deriveBeats} from './story-beats.mjs';
import {deriveReactions} from './story-reactions.mjs';
import {realizeStoryParagraph} from './story-paragraph.mjs';
import {partitionStoryScenes} from './story-chapter-boundaries.mjs';
import {inspectStoryClosure} from './story-closure.mjs';
import {layoutManuscript} from './manuscript-layout.mjs';
export function generateIntegratedDraft({canon,planning={},profiles=[],taskLabels={},taskActions={},factLabels={},layout,corpusIndex=null,corpusExclude=[]}){
 const verified=buildCanonState(canon);
 const decomposition=planning.tasks?.length?null:decomposeStoryGoals(verified.state);
 const initial=decomposition?{...verified.state,goals:[...verified.state.goals,...decomposition.goals]}:verified.state;
 if(decomposition){planning={...planning,tasks:decomposition.tasks};taskLabels={...decomposition.taskLabels,...taskLabels};taskActions={...decomposition.taskActions,...taskActions};}
 const arc=searchStoryArc(initial,planning);
 let state=initial;
 const paragraphs=[],history=[],omitted=[],trace=[],dialogueHistory=[],scenes=[];
 for(const event of arc.events){
  const result=deriveBeats(state,event);
  const reactions=deriveReactions(result.beats,profiles,{history:dialogueHistory});
  dialogueHistory.push(...reactions.filter(r=>r.dialogue));
  const scene={paragraphs:result.beats.map(beat=>({beat,reactions:reactions.filter(r=>r.beatId===beat.id)}))};
  const p=realizeStoryParagraph(scene,{taskLabels,taskActions,factLabels,history});
  history.push(...p.sentences.map(s=>s.text));
  omitted.push(...p.omitted.map(o=>({...o,eventId:event.id})));
  const corpusEvidence=corpusIndex?retrieveEventContext(corpusIndex,event,{taskLabels,taskActions,exclude:corpusExclude}):[];
  trace.push({eventId:event.id,sentences:p.sentences,causes:event.causes,corpusEvidence});
  if(p.text){paragraphs.push(p.text);scenes.push({event,text:p.text});}
  state=result.state;
 }
 const partition=partitionStoryScenes(scenes);
 const parts=partition.parts.map(part=>part.map(s=>s.text).join('\n\n'));
 const closure=inspectStoryClosure({parts:partition.parts,initial:verified.state,final:state,arcStatus:arc.status});
 const blocked=omitted.some(o=>['UNSUPPORTED_ACTION','REPEATED_SURFACE'].includes(o.reason));
 const manuscript=layout&&parts.length===11&&!blocked&&arc.status==='GOALS_REACHED'?layoutManuscript({...layout,parts}):null;
 const text=manuscript?.text??paragraphs.join('\n\n');
 return {text,parts,trace,omitted,report:{canonSha256:verified.sha256,canonEvidence:verified.evidence.length,events:arc.events.length,paragraphs:paragraphs.length,sentences:history.length,uniqueSentences:new Set(history).size,cp:[...text].length,arcStatus:arc.status,goalDecomposition:decomposition,chapterBoundaries:partition.boundaries,partitionStatus:partition.status,closure,structure:manuscript?.result??null,status:blocked?'BLOCKED_REALIZATION':arc.status!=='GOALS_REACHED'?'BLOCKED_PLAN':!manuscript?'BLOCKED_LAYOUT':'CANDIDATE_ONLY',semantic:'UNVERIFIED',officialAdmission:false}};
}
