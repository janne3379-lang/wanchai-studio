import {voiceExamples} from './voice-index.mjs';
const templates=Object.freeze({
 THANKS:{PLAIN:'고마워.',POLITE:'고마워요.',FORMAL:'감사합니다.'},
 APOLOGY:{PLAIN:'미안해.',POLITE:'미안해요.',FORMAL:'죄송합니다.'},
 ACKNOWLEDGE:{PLAIN:'알겠어.',POLITE:'알겠어요.',FORMAL:'알겠습니다.'},
 REASSURE:{PLAIN:'괜찮아.',POLITE:'괜찮아요.',FORMAL:'괜찮습니다.'},
 SURPRISE:{PLAIN:'정말이야?',POLITE:'정말이에요?',FORMAL:'정말입니까?'}
});
export function generateDialogue({index,head,speaker,addressee,episode,intent,register}){
 if(typeof addressee!=='string'||!addressee.trim()||speaker===addressee||!Object.hasOwn(templates,intent))throw Error('INVALID_DIALOGUE');
 const examples=voiceExamples(index,{head,speaker,addressee,episode});
 const registers=[...new Set(examples.examples.map(e=>e.register))];
 if(registers.length!==1||registers[0]==='UNKNOWN')return {status:'BLOCKED_REGISTER',text:null,semantic:'UNVERIFIED',officialAdmission:false};
 const chosen=registers[0];
 if(register!==undefined&&register!==chosen)throw Error('REGISTER_CONFLICT');
 return {status:'TEMPLATE_CANDIDATE_ONLY',text:templates[intent][chosen],register:chosen,intent,evidenceIds:examples.examples.map(e=>e.id),scope:'DECLARED_INTENT_DIRECTIONAL_REGISTER_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
