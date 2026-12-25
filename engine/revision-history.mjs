import {revise} from './revision.mjs';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const hashEntry=async e=>sha(JSON.stringify([e.previous,e.input,e.candidateSHA256]));
export async function replayHistory(journal){
 const {head,revision,original,originalSHA256,entries}=journal;
 if(!/^[a-f0-9]{40}$/i.test(head)||!Number.isInteger(revision)||revision<1||typeof original!=='string'||await sha(original)!==originalSHA256||!Array.isArray(entries))throw Error('INVALID_JOURNAL');
 let text=original,previous=await sha(JSON.stringify([head,revision,originalSHA256]));const snapshots=[text];
 for(const e of entries){
  if(e.previous!==previous||e.input.head!==head||e.input.text!==text||await hashEntry(e)!==e.digest)throw Error('BROKEN_CHAIN');
  const r=await revise(e.input);
  if(r.candidateSHA256!==e.candidateSHA256)throw Error('REPLAY_MISMATCH');
  text=r.candidate;previous=e.digest;snapshots.push(text);
 }
 return {text,tip:previous,snapshots,officialAdmission:false};
}
export async function appendRevision(journal,input){
 const state=await replayHistory(journal);
 if(input.head!==journal.head||input.text!==state.text)throw Error('STALE_HISTORY');
 const r=await revise(input),e={previous:state.tip,input:JSON.parse(JSON.stringify(input)),candidateSHA256:r.candidateSHA256};
 e.digest=await hashEntry(e);
 return {...journal,entries:[...journal.entries,e]};
}
export async function rollbackCandidate(journal,index,expectedTip){
 const state=await replayHistory(journal);
 if(state.tip!==expectedTip||!Number.isInteger(index)||index<0||index>=state.snapshots.length)throw Error('INVALID_ROLLBACK');
 const candidate=state.snapshots[index];
 return {candidate,candidateSHA256:await sha(candidate),revision:journal.revision,historyTip:state.tip,reviewInvalidated:true,officialAdmission:false};
}
