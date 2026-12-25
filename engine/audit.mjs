import {crosscheckH} from './crosscheck.mjs';
import {inspectStructure} from './structure.mjs';
export async function auditManuscript(input,identity){
 const binding=await crosscheckH(input);
 const draft=input.files.find(f=>f.path===input.manuscriptPath);
 const structure=inspectStructure(draft.text,identity);
 const status=structure.status==='VIOLATION'||binding.result.status==='VIOLATION'?'VIOLATION':'BLOCKED_UNVERIFIED';
 return {binding,structure,status,semantic:'UNVERIFIED',officialAdmission:false};
}
