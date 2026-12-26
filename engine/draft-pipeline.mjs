import {layoutManuscript} from './manuscript-layout.mjs';
import {preflightBeats} from './beat-preflight.mjs';
import {expandEventScene} from './event-scene.mjs';
import {diversifyNarrative} from './narrative-variation.mjs';
import {buildMemory} from './memory.mjs';
import {buildVoiceIndex} from './voice-index.mjs';
import {buildChronology} from './continuity.mjs';
import {inspectStructure} from './structure.mjs';
import {compileContract,executeContract} from './contract.mjs';
import {bindReview,verifyReview} from './review.mjs';
import {revise} from './revision.mjs';
export async function assembleDraft({head,branch,files,voiceEntries,episodes,parts,identity,findings=[],revisionRequest=null,layout=null}){
 const memory=buildMemory({head,branch,files}),voiceIndex=buildVoiceIndex({head,memory,entries:voiceEntries});
 const chronology=buildChronology({head,memory,episodes});
 if(chronology.issues.length)throw Error('CHRONOLOGY_ISSUES');
 if(!Array.isArray(parts)||parts.length!==12||!parts.every((p,i)=>p.index===i&&p.scene.episode===identity.episode))throw Error('INVALID_PARTS');
 const row=chronology.rows.find(e=>e.episode===identity.episode&&e.mode==='CURRENT');
 if(!row||parts.some(p=>p.scene.date<row.start||p.scene.date>row.end))throw Error('SCENE_DATE_OUTSIDE_EPISODE');
 const expanded=parts.map(p=>({...p,scene:expandEventScene(p.scene)}));
 const preflight=preflightBeats(expanded);
 if(preflight.status==='BLOCKED_REPETITION')throw Object.assign(Error('BLOCKED_REPETITION'),{preflight});
 const generated=expanded.map(p=>diversifyNarrative({head,memory,voiceIndex,scene:p.scene,dialogues:p.dialogues}));
 const text=layout?layoutManuscript({...layout,identity,parts:generated.slice(1).map(g=>g.text),intro:layout.intro??generated[0].paragraphs}).text:generated.map(g=>g.text).join('\n\n');
 const seen=new Set(),repetitions=[];
 for(const g of generated)for(const v of g.variants){if(seen.has(v.clause))repetitions.push(v.clause);seen.add(v.clause);}
 const contract=compileContract({head,version:'candidate-length',rules:[{id:'length',kind:'length',min:40000,max:50000,source:'H1 length target only'}]});
 const check=t=>({structure:inspectStructure(t,identity),length:executeContract(contract,t,{head,version:'candidate-length'})});
 const review=await bindReview({text,head,memory,findings});
 let revision=null;
 if(revisionRequest){await verifyReview(review,text,head);revision=await revise({...revisionRequest,text,head,expectedHead:head,expectedSHA256:review.manuscriptSHA256});}
 return {preflight,text,parts:generated.length,checks:check(text),review,repetitions,revision,revisionChecks:revision?check(revision.candidate):null,reviewInvalidated:!!revision,scope:'TWELVE_PART_CONTROLLED_CANDIDATE_ONLY',semantic:'UNVERIFIED',officialAdmission:false,status:'BLOCKED_UNVERIFIED'};
}
