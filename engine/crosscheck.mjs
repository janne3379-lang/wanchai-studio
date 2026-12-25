import {registerH,PATH,BLOB} from './ks685h.mjs';
import {buildMemory} from './memory.mjs';
import {executeContract} from './contract.mjs';
export async function crosscheckH({head,branch,files,manuscriptPath}){
 const memory=buildMemory({head,branch,files});
 const source=files.find(f=>f.path===PATH),draft=files.find(f=>f.path===manuscriptPath);
 if(!source||!draft||manuscriptPath===PATH)throw Error('MISSING_SOURCE');
 const contract=await registerH({head,path:source.path,blob:source.blob,text:source.text});
 const evidence=contract.rules.filter(r=>r.quote).map(r=>{
  const matches=memory.records.filter(x=>x.path===PATH&&x.text.includes(r.quote));
  if(matches.length!==1||r.source!==PATH+':'+matches[0].line+'@'+BLOB)throw Error('EVIDENCE_MISMATCH');
  return {id:r.id,path:PATH,line:matches[0].line,blob:BLOB};
 });
 const result=executeContract(contract,draft.text,{head,version:contract.version});
 return {head,evidence,result,scope:memory.scope,semantic:'UNVERIFIED',officialAdmission:false};
}
