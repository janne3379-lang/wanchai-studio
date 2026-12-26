// Deterministic Korean surface realization. No model, network or learned semantics.
const clean=s=>{if(typeof s!=='string'||!s.trim()||s!==s.trim()||/[\r\n]/.test(s))throw Error('INVALID_LEXEME');return s.normalize('NFC');};
export function coda(word){const s=clean(word),last=s.at(-1);if(/^[0-9]$/.test(last))return [21,8,0,16,0,0,1,8,8,0][Number(last)];const n=s.codePointAt(s.length-1)-0xac00;if(n<0||n>11171)throw Error('UNKNOWN_PRONUNCIATION');return n%28;}
const pairs={topic:['은','는'],subject:['이','가'],object:['을','를'],with:['과','와'],direction:['으로','로']};
export function particle(word,kind){const s=clean(word),p=pairs[kind];if(!Array.isArray(p))throw Error('INVALID_PARTICLE');const c=coda(s);return s+p[(c===0||(kind==='direction'&&c===8))?1:0];}
const verbs=Object.freeze({
 '보다':{past:'보았다',present:'본다',polite:'봅니다'},
 '읽다':{past:'읽었다',present:'읽는다',polite:'읽습니다'},
 '확인하다':{past:'확인했다',present:'확인한다',polite:'확인합니다'},
 '건네다':{past:'건넸다',present:'건넨다',polite:'건넵니다'},
 '기다리다':{past:'기다렸다',present:'기다린다',polite:'기다립니다'},
 '정리하다':{past:'정리했다',present:'정리한다',polite:'정리합니다'}
});
export function realizeClause({subject,object,verb,form='past',topic=false}){
 if(!Object.hasOwn(verbs,verb)||!Object.hasOwn(verbs[verb],form))throw Error('UNSUPPORTED_VERB_FORM');
 if(typeof topic!=='boolean')throw Error('INVALID_TOPIC');
 return particle(subject,topic?'topic':'subject')+' '+particle(object,'object')+' '+verbs[verb][form]+'.';
}
export function realizeScene(clauses){if(!Array.isArray(clauses)||!clauses.length||clauses.length>1000)throw Error('INVALID_CLAUSES');return {text:clauses.map(realizeClause).join(' '),clauses:clauses.length,scope:'EXPLICIT_CLAUSE_REALIZATION_ONLY',semantic:'UNVERIFIED',officialAdmission:false};}
