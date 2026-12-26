import {retrieveContext} from './corpus-context.mjs';
import {particle} from './korean-realizer.mjs';
const split=s=>s.match(/[^.!?。！？\n]+[.!?。！？]/gu)??[];
export function learnScenePatterns(index,{actors=[],query='',exclude=[]}={}){
 const blocks=retrieveContext(index,query,{limit:120,exclude});
 const patterns=[];
 for(const b of blocks)for(const raw of split(b.text)){
  const s=raw.trim();
  if(/[“”「」"'<>]/u.test(s))continue;
  for(const actor of actors){
   if(!actor)continue;
   for(const [kind,suffixes] of Object.entries({topic:['은','는'],subject:['이','가']})){
    for(const suffix of suffixes){
     const prefix=actor+suffix+' ';
     if(!s.startsWith(prefix))continue;
     const tail=s.slice(prefix.length);
     if(actors.some(a=>a&&tail.includes(a)))continue;
     patterns.push({kind,tail,documentId:b.documentId,sourceActor:actor});
    }
   }
  }
 }
 return patterns;
}
export function proposeSceneExpressions(patterns,{actor,target,action,history=[]}){
 if(!actor||!target||!action)return [];
 const seen=new Set(history);
 return patterns.filter(p=>p.tail.includes(target)&&p.tail.includes(action)).map(p=>({text:actor+particle(actor,p.kind)+' '+p.tail,documentId:p.documentId,status:'UNVERIFIED_PATTERN_ADAPTATION'})).filter(p=>{if(seen.has(p.text))return false;seen.add(p.text);return true;});
}
