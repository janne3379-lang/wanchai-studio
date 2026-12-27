import {particle} from './korean-realizer.mjs';
import {composeStoryScenes} from './story-scene-compose.mjs';
import {realizeInteractions} from './narrative-interaction.mjs';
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
export function generateIntegratedDraft({canon,planning={},profiles=[],taskLabels={},taskActions={},factLabels={},layout,corpusIndex=null,corpusExclude=[],observationCatalog=[],causalComposition=false,reportPolicy=false,observationSpacing=0,replaceReportedAction=false,strictTaskLexicon=false,sceneComposition=false,groundedMotivation=false,characterResponse=false,characterPlanning=false}){
 const verified=buildCanonState(canon);
 const decomposition=planning.tasks?.length?null:decomposeStoryGoals(verified.state,{dependencies:planning.goalDependencies??[],requireHandoffs:planning.requireHandoffs===true});
 const initial=decomposition?{...verified.state,goals:[...verified.state.goals,...decomposition.goals]}:verified.state;
 if(decomposition){planning={...planning,tasks:decomposition.tasks};taskLabels={...decomposition.taskLabels,...taskLabels};taskActions={...decomposition.taskActions,...taskActions};}
 if(strictTaskLexicon){taskActions={...taskActions};for(const [fact,label] of Object.entries(taskLabels))if(taskActions[fact]==='완료'&&!/(준비|업무|작업|절차|작성|정리|점검|확인|전달|검토|처리|수리|복구|인수인계|보고)$/.test(label))taskActions[fact]='확인';}
 if(characterPlanning)planning={...planning,preferences:profiles.flatMap(p=>(p.taskPreferences??[]).map(t=>({actor:p.actor,target:t.target,weight:t.weight})))};
 const arc=searchStoryArc(initial,planning);
 let state=initial;
 const observationSpecs=[],baseSegments=[],interactionReports=[],scheduledFacts=new Set();
 let lastObservation=-Infinity;
 const paragraphs=[],history=[],omitted=[],trace=[],dialogueHistory=[],scenes=[];
 for(const event of arc.events){
  const result=deriveBeats(state,event);
  const reactions=deriveReactions(result.beats,profiles,{history:dialogueHistory});
  dialogueHistory.push(...reactions.filter(r=>r.dialogue));
  const scene={paragraphs:result.beats.map(beat=>({beat,reactions:reactions.filter(r=>r.beatId===beat.id)}))};
  let p=realizeStoryParagraph(scene,{taskLabels,taskActions,factLabels,history});
  if(event.disruption){
   const beat=result.beats.find(b=>b.kind==='action');
   const text=event.disruption.label;
   p={...p,text,sentences:[{text,beatId:beat.id,sourceBeatIds:[beat.id]}],omitted:p.omitted.filter(o=>o.beatId!==beat.id)};
  }
  if(event.handoff){
   const beat=result.beats.find(b=>b.kind==='action');
   const text=particle(event.actor,'topic')+' '+event.handoff.listener+'에게 '+particle(event.handoff.sourceFact,'subject')+' 완료되었다고 알렸다.';
   p={...p,text,sentences:[{text,beatId:beat.id,sourceBeatIds:[beat.id]}],omitted:p.omitted.filter(o=>o.beatId!==beat.id)};
  }
  history.push(...p.sentences.map(s=>s.text));
  omitted.push(...p.omitted.map(o=>({...o,eventId:event.id})));
  const corpusEvidence=corpusIndex?retrieveEventContext(corpusIndex,event,{taskLabels,taskActions,exclude:corpusExclude}):[];
  trace.push({eventId:event.id,handoff:event.handoff??null,disruption:event.disruption??null,emotionEvidence:event.emotionEvidence??[],characterBias:event.characterBias??0,place:state.actors.find(a=>a.id===event.actor).place,sentences:p.sentences,causes:event.causes,corpusEvidence});
  const actor=state.actors.find(a=>a.id===event.actor);
  for(const o of observationCatalog)if(o.place===actor.place&&state.facts.includes(o.fact)&&!scheduledFacts.has(o.fact)&&(!observationSpacing||baseSegments.length-lastObservation>=observationSpacing)){observationSpecs.push({...o,eventId:event.id,actor:event.actor});scheduledFacts.add(o.fact);lastObservation=baseSegments.length;}
  const following=arc.events[baseSegments.length+1];
  if(reportPolicy&&event.type==='task'&&following&&following.actor!==event.actor&&following.requires?.includes(event.target)&&baseSegments.length%3===0)interactionReports.push({fact:event.target,listener:following.actor});
  baseSegments.push({...p,beats:result.beats,eventId:event.id});
  state=result.state;
 }
 const interactions=reportPolicy?realizeInteractions(initial,arc.events,baseSegments,{profiles,taskLabels,taskActions,reports:interactionReports,replaceReportedAction,characterResponse}).segments:baseSegments;
 if(reportPolicy)for(const [i,s] of interactions.entries()){trace[i].interactions=s.additions;trace[i].replacedBeatIds=s.replacedBeatIds;trace[i].sentences=trace[i].sentences.filter(x=>!s.replacedBeatIds.includes(x.beatId));}
 const expanded=realizeObservations(initial,arc.events,interactions,{observations:observationSpecs});
 for(const [i,s] of expanded.segments.entries()){
  trace[i].observations=s.expansions;
  const event=arc.events[i],prior=arc.events[i-1];
  if(groundedMotivation&&event.type==='task'&&!s.text.includes('“')){
   const next=arc.events[i+1];
   if(next?.requires?.includes(event.target)&&next.actor===event.actor&&taskLabels[next.target]&&taskActions[next.target]==='완료'&&/준비$/.test(taskLabels[next.target])){
    const prefix=taskLabels[next.target]+'를 마치려면 ';
    const label=taskLabels[event.target];
    if(label&&taskActions[event.target]==='확인'){const line=prefix+label+' 확인이 필요했다.';s.text=line+' '+s.text;trace[i].motivation={target:next.target,requiredFact:event.target,nextEventId:next.id,text:line};}
   }
  }
  if(causalComposition&&prior&&i%5===0&&event.causes?.includes(prior.id)&&s.text.trim()&&!s.text.includes('“')){
   s.text=(event.actor===prior.actor?'이어서 ':'뒤이어 ')+s.text;
   trace[i].connectorEvidence=prior.id;
  }
  if(s.text.trim()){paragraphs.push(s.text.trim());scenes.push({event:arc.events[i],place:trace[i].place,text:s.text.trim()});}
 }
 const partition=partitionStoryScenes(scenes);
 const grouped=sceneComposition?(partition.parts.length?partition.parts:[scenes]).map(part=>composeStoryScenes(part)):null;
 const parts=partition.parts.map((part,i)=>(grouped?grouped[i]:part).map(s=>s.text).join('\n\n'));
 const sceneTrace=grouped?.flatMap((part,i)=>part.map(g=>({chapter:i+1,eventIds:g.eventIds,text:g.text})))??[];
 const closure=inspectStoryClosure({parts:partition.parts,initial:verified.state,final:state,arcStatus:arc.status});
 const blocked=omitted.some(o=>['UNSUPPORTED_ACTION','REPEATED_SURFACE'].includes(o.reason));
 const manuscript=layout&&parts.length===11&&!blocked&&arc.status==='GOALS_REACHED'?layoutManuscript({...layout,parts}):null;
 const text=manuscript?.text??(grouped?grouped.flat().map(g=>g.text).join('\n\n'):paragraphs.join('\n\n'));
 return {text,parts,trace,sceneTrace,omitted,report:{canonSha256:verified.sha256,canonEvidence:verified.evidence.length,events:arc.events.length,paragraphs:grouped?sceneTrace.length:paragraphs.length,eventParagraphs:paragraphs.length,observations:expanded.segments.flatMap(s=>s.expansions).length,reports:trace.flatMap(t=>t.interactions??[]).filter(a=>a.kind==='report').length,sentences:history.length,observationSentences:expanded.segments.flatMap(s=>s.expansions).length,uniqueSentences:new Set(history).size,cp:[...text].length,arcStatus:arc.status,goalDecomposition:decomposition,chapterBoundaries:partition.boundaries,partitionStatus:partition.status,closure,structure:manuscript?.result??null,status:blocked?'BLOCKED_REALIZATION':arc.status!=='GOALS_REACHED'?'BLOCKED_PLAN':!manuscript?'BLOCKED_LAYOUT':'CANDIDATE_ONLY',semantic:'UNVERIFIED',officialAdmission:false}};
}
