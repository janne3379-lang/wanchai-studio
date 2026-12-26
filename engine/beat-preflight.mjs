// Preflight declared story beats; do not inflate output by recycling actions.
import {realizeStoryClause} from './clause-realizer.mjs';
export function preflightBeats(parts,{minUniqueRatio=0.8}={}){
 if(!Array.isArray(parts)||!parts.length||!Number.isFinite(minUniqueRatio)||minUniqueRatio<0||minUniqueRatio>1)throw Error('INVALID_PREFLIGHT');
 const seen=new Map(),duplicates=[];let total=0;
 for(const p of parts){if(!Array.isArray(p.scene?.beats)||!p.scene.beats.length)throw Error('INVALID_BEATS');
 for(const b of p.scene.beats){realizeStoryClause(b.clause);const c=b.clause,key=JSON.stringify([c.subject.normalize('NFC'),c.object?.normalize('NFC')??null,c.verb,c.recipient?.normalize('NFC')??null,c.partner?.normalize('NFC')??null]);total++;
 if(seen.has(key))duplicates.push({part:p.index,beat:b.id,first:seen.get(key)});else seen.set(key,{part:p.index,beat:b.id});}}
 const unique=seen.size,ratio=unique/total;
 return {total,unique,ratio,duplicates,status:ratio<minUniqueRatio?'BLOCKED_REPETITION':'PREFLIGHT_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}

