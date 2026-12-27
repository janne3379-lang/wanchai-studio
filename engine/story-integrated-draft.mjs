import {realizeObservations} from './narrative-observation.mjs';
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
export function generateIntegratedDraft({canon,planning={},profiles=[],taskLabels={},taskActions={},factLabels={},layout,corpusIndex=null,corpusExclude=[],observationCatalog=[],causalComposition=false}){
 const verified=buildCanonState(canon);
 const decomposition=planning.tasks?.length?null:decomposeStoryGoals(verified.state);
 const initial=decomposition?{...verified.state,goals:[...verified.state.goals,...decomposition.goals]}:verified.state;
 if(decomposition){planning={...planning,tasks:decomposition.tasks};taskLabels={...decomposition.taskLabels,...taskLabels};taskActions={...decomposition.taskActions,...taskActions};}
 const arc=searchStoryArc(initial,planning);
 let state=initial;
 const observationSpecs=[],baseSegments=[];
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
  const actor=state.actors.find(a=>a.id===event.actor);
  for(const o of observationCatalog)if(o.place===actor.place&&state.facts.includes(o.fact))observationSpecs.push({...o,eventId:event.id,actor:event.actor});
  baseSegments.push({eventId:event.id,text:p.text});
  state=result.state;
 }
 const expanded=realizeObservations(initial,arc.events,baseSegments,{observations:observationSpecs});
 for(const [i,s] of expanded.segments.entries()){
  trace[i].observations=s.expansions;
  const event=arc.events[i],prior=arc.events[i-1];
  if(causalComposition&&prior&&i%5===0&&event.causes?.includes(prior.id)&&s.text.trim()&&!s.text.includes('“')){
   s.text=(event.actor===prior.actor?'이어서 ':'뒤이어 ')+s.text;
   trace[i].connectorEvidence=prior.id;
  }
  if(s.text.trim()){paragraphs.push(s.text.trim());scenes.push({event:arc.events[i],text:s.text.trim()});}
 }
 const partition=partitionStoryScenes(scenes);
 const parts=partition.parts.map(part=>part.map(s=>s.text).join('\n\n'));
 const closure=inspectStoryClosure({parts:partition.parts,initial:verified.state,final:state,arcStatus:arc.status});
 const blocked=omitted.some(o=>['UNSUPPORTED_ACTION','REPEATED_SURFACE'].includes(o.reason));
 const manuscript=layout&&parts.length===11&&!blocked&&arc.status==='GOALS_REACHED'?layoutManuscript({...layout,parts}):null;
 const text=manuscript?.text??paragraphs.join('\n\n');
 return {text,parts,trace,omitted,report:{canonSha256:verified.sha256,canonEvidence:verified.evidence.length,events:arc.events.length,paragraphs:paragraphs.length,observations:expanded.segments.flatMap(s=>s.expansions).length,sentences:history.length,observationSentences:expanded.segments.flatMap(s=>s.expansions).length,uniqueSentences:new Set(history).size,cp:[...text].length,arcStatus:arc.status,goalDecomposition:decomposition,chapterBoundaries:partition.boundaries,partitionStatus:partition.status,closure,structure:manuscript?.result??null,status:blocked?'BLOCKED_REALIZATION':arc.status!=='GOALS_REACHED'?'BLOCKED_PLAN':!manuscript?'BLOCKED_LAYOUT':'CANDIDATE_ONLY',semantic:'UNVERIFIED',officialAdmission:false}};
}
