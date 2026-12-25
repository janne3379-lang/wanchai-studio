import {inspectPart} from './core.mjs';
export function compileContract({head,version,rules}){
 if(!/^[a-f0-9]{40}$/i.test(head)||typeof version!=='string'||!version.trim()||!Array.isArray(rules)||!rules.length)throw Error('INVALID_CONTRACT');
 const ids=new Set();
 return Object.freeze({head,version,rules:Object.freeze(rules.map(r=>{
  if(typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.source!=='string'||!r.source.trim())throw Error('INVALID_RULE');
  ids.add(r.id);
  if(r.kind==='length'&&(!Number.isInteger(r.min)||!Number.isInteger(r.max)||r.min<0||r.max<r.min))throw Error('INVALID_LENGTH');
  if(r.kind==='paragraphs'&&(!Number.isInteger(r.count)||r.count<1))throw Error('INVALID_PARAGRAPHS');
  if(['required','forbidden'].includes(r.kind)&&(typeof r.term!=='string'||!r.term))throw Error('INVALID_TERM');
  return Object.freeze({...r});
 }))});
}
export function executeContract(contract,text,{head,version}){
 if(head!==contract.head||version!==contract.version)throw Error('STALE_CONTRACT');
 if(typeof text!=='string')throw Error('INVALID_TEXT');
 const results=contract.rules.map(r=>{
  let pass;
  switch(r.kind){
   case 'length':pass=inspectPart(text,{min:r.min,max:r.max}).issues.every(x=>x.code!=='LENGTH');break;
   case 'paragraphs':pass=text.split(/\n\s*\n/).filter(x=>x.trim()).length===r.count;break;
   case 'required':pass=text.includes(r.term);break;
   case 'forbidden':pass=!text.includes(r.term);break;
   default:return {id:r.id,source:r.source,status:'UNKNOWN'};
  }
  return {id:r.id,source:r.source,status:pass?'PASS':'FAIL'};
 });
 return {results,status:results.some(r=>r.status==='FAIL')?'VIOLATION':results.some(r=>r.status==='UNKNOWN')?'BLOCKED_UNKNOWN':'STRUCTURAL_PASS_ONLY',officialAdmission:false,semantic:'UNVERIFIED'};
}
