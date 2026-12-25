import {revise} from './revision.mjs';
export async function reviseBatch(input){
 if(!Array.isArray(input.edits)||!input.edits.length||!Array.isArray(input.authorized))throw Error('INVALID_BATCH');
 const ids=new Set(),edits=[...input.edits];
 for(const e of edits){
  if(typeof e.id!=='string'||!e.id.trim()||ids.has(e.id)||!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.end<=e.start)throw Error('INVALID_BATCH_EDIT');
  ids.add(e.id);
 }
 edits.sort((a,b)=>a.start-b.start||a.end-b.end);
 for(let i=1;i<edits.length;i++)if(edits[i].start<edits[i-1].end)throw Error('BATCH_CONFLICT');
 const result=await revise({...input,edits});
 let delta=0;
 const applied=edits.map(e=>{const newStart=e.start+delta,newEnd=newStart+[...e.after].length;delta+=newEnd-newStart-(e.end-e.start);return {id:e.id,authorizationId:e.authorizationId,start:e.start,end:e.end,newStart,newEnd};});
 return {...result,applied,delta,atomicCandidate:true};
}
