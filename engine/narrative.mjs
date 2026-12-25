// Controlled narrative realization from explicit scene plans.
import {planScene} from './scene-plan.mjs';
import {voiceExamples} from './voice-index.mjs';
export function generateNarrative({head,memory,scene,voiceIndex,dialogues=[]}){
 const plan=planScene({head,memory,scene});
 if(!voiceIndex||voiceIndex.head!==head||!Array.isArray(dialogues))throw Error('INVALID_VOICE_BINDING');
 const used=new Set(),byBeat=new Map();
 for(const d of dialogues){
 if(!plan.beats.some(b=>b.id===d.after)||used.has(d.after)||!plan.cast.includes(d.speaker)||!plan.cast.includes(d.addressee)||d.speaker===d.addressee)throw Error('INVALID_DIALOGUE');
 const examples=voiceExamples(voiceIndex,{head,speaker:d.speaker,addressee:d.addressee,episode:plan.episode,register:d.register});
 if(!['PLAIN','POLITE','FORMAL'].includes(d.register)||examples.status==='UNKNOWN')throw Error('UNKNOWN_VOICE');
 const endings={PLAIN:'다.',POLITE:'요.',FORMAL:'습니다.'};
 if(typeof d.text!=='string'||!d.text.trim()||/[\r\n“”"]/.test(d.text)||!d.text.endsWith(endings[d.register]))throw Error('UNSUPPORTED_DIALOGUE_ENDING');
 used.add(d.after);byBeat.set(d.after,d);
 }
 const paragraphs=plan.beats.map((b,i)=>{
 const prefix=i===0?'':b.actor===plan.beats[i-1].actor?'이어서 ':'그 뒤 ';
 const d=byBeat.get(b.id);
 return prefix+b.preview+(d?'\n\n“'+d.text+'”':'');
 });
 return {text:paragraphs.join('\n\n'),paragraphs,head,episode:plan.episode,scope:'CONTROLLED_NARRATIVE_FROM_DECLARED_BEATS',dialogueScope:'CALLER_AUTHORED_ENDING_CHECK_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
