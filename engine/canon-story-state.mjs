import {createHash} from 'node:crypto';
import {createStoryState} from './story-state.mjs';
export function buildCanonState({source,expectedSha256,actors,places,facts=[],goals=[]}){
 if(typeof source!=='string'||!source.length||!/^[a-f0-9]{64}$/.test(expectedSha256??''))throw Error('INVALID_CANON_SOURCE');
 const sha256=createHash('sha256').update(source,'utf8').digest('hex');
 if(sha256!==expectedSha256)throw Error('CANON_HASH_MISMATCH');
 const evidence=[];
 const verify=(entry,label)=>{
  if(typeof entry.quote!=='string'||!entry.quote.trim()||!source.includes(entry.quote)||!entry.quote.includes(label))throw Error('MISSING_CANON_EVIDENCE');
  evidence.push({label,quote:entry.quote,offset:source.indexOf(entry.quote)});
 };
 for(const a of actors)verify(a,a.id);
 for(const p of places)verify(p,p.id);
 for(const f of facts)verify(f,f.fact);
 const state=createStoryState({actors:actors.map(({quote,...a})=>a),places:places.map(p=>p.id),facts:facts.map(f=>f.fact),goals});
 return {state,sha256,evidence,semantic:'UNVERIFIED',assumptions:['actor location, energy and emotion require editorial verification','goals are proposed, not canon'],officialAdmission:false};
}
