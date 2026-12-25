import {bindReview,verifyReview} from './review.mjs';
import {inspectStructure} from './structure.mjs';
import {revise} from './revision.mjs';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export async function recheckRevision({transaction,original,revisionInput,head,memory,priorReview,findings,identity}){
 if(transaction.head!==head||revisionInput.head!==head||revisionInput.text!==original||await sha(original)!==transaction.originalSHA256||await sha(transaction.candidate)!==transaction.candidateSHA256||transaction.originalSHA256===transaction.candidateSHA256)throw Error('INVALID_TRANSACTION');
 const replay=await revise(revisionInput);
 if(replay.candidate!==transaction.candidate||replay.candidateSHA256!==transaction.candidateSHA256)throw Error('REPLAY_MISMATCH');
 await verifyReview(priorReview,original,head);
 const fresh=await bindReview({text:transaction.candidate,head,memory,findings});
 const structure=inspectStructure(transaction.candidate,identity);
 return {head,originalSHA256:transaction.originalSHA256,candidateSHA256:transaction.candidateSHA256,priorReviewStatus:'INVALIDATED',review:fresh,structure,status:structure.status==='VIOLATION'?'VIOLATION':'BLOCKED_UNVERIFIED',semantic:'UNVERIFIED',officialAdmission:false};
}
