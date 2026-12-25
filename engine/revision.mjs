import {applyEdits} from './core.mjs';
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
export async function revise({text,head,expectedHead,expectedSHA256,authorized,edits}){
 if(typeof text!=='string'||! /^[a-f0-9]{40}$/i.test(head)||head!==expectedHead||await sha(text)!==expectedSHA256||!Array.isArray(authorized)||!Array.isArray(edits)||!edits.length)throw Error('INVALID_REVISION_BINDING');
 const chars=[...text],ranges=new Map();
 for(const a of authorized){
  if(!a.id||ranges.has(a.id)||!Number.isInteger(a.start)||!Number.isInteger(a.end)||a.start<0||a.end<=a.start||a.end>chars.length||chars.slice(a.start,a.end).join('')!==a.quote)throw Error('INVALID_AUTHORIZATION');
  ranges.set(a.id,a);
 }
 const sorted=[...edits].sort((a,b)=>a.start-b.start);let cursor=0,offset=0;const untouched=[];
 for(const e of sorted){
  const a=ranges.get(e.authorizationId);
  if(!a||!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.start<cursor||e.end<=e.start||e.start<a.start||e.end>a.end||typeof e.after!=='string'||e.before===e.after)throw Error('UNAUTHORIZED_EDIT');
  const part=chars.slice(cursor,e.start).join('');
  untouched.push({start:cursor,end:e.start,newStart:cursor+offset,newEnd:e.start+offset,sha256:await sha(part)});
  offset+=[...e.after].length-(e.end-e.start);cursor=e.end;
 }
 untouched.push({start:cursor,end:chars.length,newStart:cursor+offset,newEnd:chars.length+offset,sha256:await sha(chars.slice(cursor).join(''))});
 const candidate=applyEdits(text,sorted),next=[...candidate];
 for(const u of untouched)if(await sha(next.slice(u.newStart,u.newEnd).join(''))!==u.sha256)throw Error('PRESERVATION_FAILURE');
 return {head,originalSHA256:expectedSHA256,candidateSHA256:await sha(candidate),candidate,untouched,status:'CANDIDATE_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
