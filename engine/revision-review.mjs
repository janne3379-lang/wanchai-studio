import {bindReview,verifyReview} from './review.mjs';
import {revise} from './revision.mjs';
export async function reviseReviewed({text,head,memory,report,approvals,edits}){
 await verifyReview(report,text,head);
 if(!Array.isArray(approvals)||!Array.isArray(edits)||!edits.length)throw Error('INVALID_REQUEST');
 const rebuilt=await bindReview({text,head,memory,findings:report.findings});
 const byId=new Map(rebuilt.findings.map(f=>[f.id,f]));
 const authorized=[],seen=new Set();
 for(const a of approvals){
  const f=byId.get(a.findingId);
  if(!f||seen.has(a.findingId)||a.approved!==true||a.manuscriptSHA256!==rebuilt.manuscriptSHA256||a.head!==head||a.quoteSHA256!==f.quoteSHA256||a.sourceSHA256!==f.sourceSHA256)throw Error('INVALID_APPROVAL');
  const old=report.findings.find(x=>x.id===f.id);
  if(old.quoteSHA256!==f.quoteSHA256||old.sourceSHA256!==f.sourceSHA256)throw Error('STALE_EVIDENCE');
  seen.add(f.id);authorized.push({id:f.id,start:f.start,end:f.end,quote:f.quote});
 }
 const result=await revise({text,head,expectedHead:report.head,expectedSHA256:report.manuscriptSHA256,authorized,edits});
 return {...result,reviewInvalidated:true,approvalScope:'CALLER_DECLARED_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
