import {indexCorpus,retrieveContext} from './corpus-context.mjs';
import {measureNovelty} from './corpus-language.mjs';
export function deduplicateDocuments(docs){
 const groups=new Map();
 for(const d of docs){
  const m=d.id.match(/SC(\d+)_R(\d+)/);const key=m?m[1]:d.id;
  const revision=m?Number(m[2]):0;const old=groups.get(key);
  if(!old||revision>old.revision||revision===old.revision&&d.id.split('/').length<old.doc.id.split('/').length)groups.set(key,{revision,doc:d});
 }
 return [...groups.values()].map(x=>x.doc);
}
const words=s=>s.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu)??[];
const end=t=>/[.!?。！？]/.test(t);
export function trainSentences(blocks){
 const transitions=new Map(),starts=new Map();
 const add=(map,key,value)=>{const m=map.get(key)??new Map();m.set(value,(m.get(value)??0)+1);map.set(key,m);};
 for(const b of blocks)for(const s of b.text.match(/[^.!?。！？\n]+[.!?。！？]/g)??[]){
  const ts=words(s);if(ts.length<5)continue;
  add(starts,'',ts[0]);
  for(let i=1;i<ts.length;i++)for(let k=1;k<=Math.min(2,i);k++)add(transitions,JSON.stringify(ts.slice(i-k,i)),ts[i]);
 }
 return {transitions,starts};
}
function pick(m,random){if(!m?.size)return null;let n=random()*[...m.values()].reduce((a,b)=>a+b,0);for(const [v,w] of m){n-=w;if(n<0)return v;}return null;}
export function generateSentences(model,{count=30,random=Math.random,maxWords=60}={}){
 const result=[],seen=new Set();
 for(let attempt=0;attempt<count*20&&result.length<count;attempt++){
  const first=pick(model.starts.get(''),random);if(!first)break;
  const ts=[first];while(ts.length<maxWords&&!end(ts.at(-1))){
   const next=pick(model.transitions.get(JSON.stringify(ts.slice(-2)))??model.transitions.get(JSON.stringify(ts.slice(-1))),random);
   if(!next)break;ts.push(next);
  }
  if(!end(ts.at(-1))||ts.length<5)continue;
  const s=ts.join(' ').replace(/\s+([,.!?。！？])/g,'$1');if(!seen.has(s)){seen.add(s);result.push(s);}
 }
 return result;
}
export function generateSentenceCandidate(documents,query,options={}){
 const index=indexCorpus(deduplicateDocuments(documents));
 const context=retrieveContext(index,query,{limit:80,exclude:options.exclude??[]});
 const model=trainSentences(context);
 const sentences=generateSentences(model,options);
 const text=sentences.join('\n');
 return {text,sentences:sentences.length,documents:new Set(context.map(b=>b.documentId)).size,overlap:measureNovelty(text,context.map(b=>b.text).join('\n')),semantic:'UNVERIFIED',officialAdmission:false};
}
