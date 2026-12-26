// Bounded surface variation; never invent facts or silently pad repeated beats.
import {generateNarrative} from './narrative.mjs';
import {selectExpression} from './context-expression.mjs';
import {planScene} from './scene-plan.mjs';
export function diversifyNarrative(input){
 const base=generateNarrative(input),plan=planScene(input);
 const counts=new Map(),issues=[],variants=[];
 const history=[];
 const paragraphs=plan.beats.map((beat,i)=>{
 const previous=plan.beats[i-1],key=beat.preview.normalize('NFC');
 const count=(counts.get(key)||0)+1;counts.set(key,count);
 if(count>1)issues.push({code:'REPEATED_CLAUSE',beat:beat.id,count});
 const oldPrefix=i===0?'':beat.actor===previous.actor?'이어서 ':'그 뒤 ';
 const {prefix}=selectExpression({first:i===0,sameActor:i>0&&beat.actor===previous.actor,history});
 if(prefix)history.push(prefix);
 const original=base.paragraphs[i];
 if(!original.startsWith(oldPrefix+beat.preview))throw Error('BASE_MISMATCH');
 const suffix=original.slice((oldPrefix+beat.preview).length);
 variants.push({beat:beat.id,prefix,clause:beat.preview});
 return prefix+beat.preview+suffix;
 });
 return {...base,text:paragraphs.join('\n\n'),paragraphs,variants,issues,variationScope:'CONNECTOR_ONLY_EXACT_CLAUSE_AND_DIALOGUE_PRESERVED',status:issues.length?'REPETITION_REVIEW_REQUIRED':'SURFACE_CANDIDATE_ONLY'};
}
