// Evidence-bound, manually attributed voice examples; no automatic speaker inference.
export function buildVoiceIndex({head,memory,entries}){
 if(!/^[a-f0-9]{40}$/i.test(head)||memory.head!==head||!Array.isArray(entries))throw Error('INVALID_BINDING');
 const ids=new Set(),rows=[];
 for(const e of entries){
 if(typeof e.id!=='string'||!e.id.trim()||ids.has(e.id)||typeof e.speaker!=='string'||!e.speaker.trim()||typeof e.addressee!=='string'||!e.addressee.trim()||!['POLITE','PLAIN','FORMAL','UNKNOWN'].includes(e.register)||!Number.isInteger(e.episode)||e.episode<1)throw Error('INVALID_VOICE_ENTRY');
 const s=e.source;
 if(!s||typeof s.quote!=='string'||!s.quote.trim()||!memory.records.some(r=>r.path===s.path&&r.line===s.line&&r.text.includes(s.quote)))throw Error('MISSING_EVIDENCE');
 if(typeof e.utterance!=='string'||!e.utterance.trim()||!s.quote.includes(e.utterance))throw Error('INVALID_UTTERANCE');
 ids.add(e.id);rows.push(JSON.parse(JSON.stringify(e)));
 }
 return {head,rows,scope:'MANUALLY_ATTRIBUTED_EXAMPLES_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
export function voiceExamples(index,{head,speaker,addressee,episode,register}){
 if(head!==index.head||!Number.isInteger(episode)||episode<1||typeof speaker!=='string'||!speaker.trim())throw Error('INVALID_QUERY');
 const rows=index.rows.filter(e=>e.speaker===speaker&&e.episode<=episode&&(addressee===undefined||e.addressee===addressee)&&(register===undefined||e.register===register));
 return {status:rows.length?'EXAMPLES_ONLY':'UNKNOWN',examples:JSON.parse(JSON.stringify(rows)),semantic:'UNVERIFIED',officialAdmission:false};
}
