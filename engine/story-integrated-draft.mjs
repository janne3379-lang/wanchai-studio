import {buildCanonState} from './canon-story-state.mjs';
import {searchStoryArc} from './story-arc-search.mjs';
import {deriveBeats} from './story-beats.mjs';
import {deriveReactions} from './story-reactions.mjs';
import {realizeStoryParagraph} from './story-paragraph.mjs';
import {layoutManuscript} from './manuscript-layout.mjs';
export function generateIntegratedDraft({canon,planning={},profiles=[],taskLabels={},factLabels={},layout}){
 const verified=buildCanonState(canon);
 const arc=searchStoryArc(verified.state,planning);
 let state=verified.state;
 const paragraphs=[],history=[],omitted=[],trace=[],dialogueHistory=[];
 for(const event of arc.events){
  const result=deriveBeats(state,event);
  const reactions=deriveReactions(result.beats,profiles,{history:dialogueHistory});
  dialogueHistory.push(...reactions.filter(r=>r.dialogue));
  const scene={paragraphs:result.beats.map(beat=>({beat,reactions:reactions.filter(r=>r.beatId===beat.id)}))};
  const p=realizeStoryParagraph(scene,{taskLabels,factLabels,history});
  history.push(...p.sentences.map(s=>s.text));
  omitted.push(...p.omitted.map(o=>({...o,eventId:event.id})));
  trace.push({eventId:event.id,sentences:p.sentences,causes:event.causes});
  if(p.text)paragraphs.push(p.text);
  state=result.state;
 }
 const parts=[];
 if(paragraphs.length>=11)for(let i=0;i<11;i++)parts.push(paragraphs.slice(Math.floor(i*paragraphs.length/11),Math.floor((i+1)*paragraphs.length/11)).join('\n\n'));
 const blocked=omitted.some(o=>['UNSUPPORTED_ACTION','REPEATED_SURFACE'].includes(o.reason));
 const manuscript=layout&&parts.length===11&&!blocked&&arc.status==='GOALS_REACHED'?layoutManuscript({...layout,parts}):null;
 const text=manuscript?.text??paragraphs.join('\n\n');
 return {text,parts,trace,omitted,report:{canonSha256:verified.sha256,canonEvidence:verified.evidence.length,events:arc.events.length,paragraphs:paragraphs.length,sentences:history.length,uniqueSentences:new Set(history).size,cp:[...text].length,arcStatus:arc.status,structure:manuscript?.result??null,status:blocked?'BLOCKED_REALIZATION':arc.status!=='GOALS_REACHED'?'BLOCKED_PLAN':!manuscript?'BLOCKED_LAYOUT':'CANDIDATE_ONLY',semantic:'UNVERIFIED',officialAdmission:false}};
}
