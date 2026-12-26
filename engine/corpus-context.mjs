import {trainCorpus,sampleCorpus,measureNovelty} from './corpus-language.mjs';
const tokens=s=>s.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
export function indexCorpus(documents){
 const blocks=[],df=new Map();
 for(const d of documents){
  if(typeof d.text!=='string'||typeof d.id!=='string')throw Error('INVALID_DOCUMENT');
  for(const [i,p] of d.text.split(/\n\s*\n/).entries()){
   const words=tokens(p);if(words.length<8||/^[#*]/.test(p.trim()))continue;
   const tf=new Map();for(const w of words)tf.set(w,(tf.get(w)??0)+1);
   for(const w of tf.keys())df.set(w,(df.get(w)??0)+1);
   blocks.push({id:d.id+':'+i,documentId:d.id,text:p,tf,length:words.length});
  }
 }
 return {blocks,df,avg:blocks.reduce((s,b)=>s+b.length,0)/Math.max(1,blocks.length)};
}
export function retrieveContext(index,query,{limit=24,exclude=[]}={}){
 const terms=[...new Set(tokens(query))],n=index.blocks.length,excluded=new Set(exclude);
 return index.blocks.filter(b=>!excluded.has(b.documentId)).map(b=>{
  let score=0;for(const w of terms){const f=b.tf.get(w)??0;if(f)score+=Math.log(1+(n-(index.df.get(w)??0)+.5)/((index.df.get(w)??0)+.5))*f*2.2/(f+1.2*(.25+.75*b.length/Math.max(1,index.avg)));}
  return {id:b.id,documentId:b.documentId,text:b.text,score};
 }).filter(b=>b.score>0).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,limit);
}
export function generateContextCandidate(index,query,{limit=1000,random=Math.random,exclude=[]}={}){
 const context=retrieveContext(index,query,{exclude});
 if(!context.length)return {text:'',status:'NO_CONTEXT',officialAdmission:false};
 const model=trainCorpus(context.map(b=>b.text),{order:5});
 const text=sampleCorpus(model,{seed:query,limit,random});
 return {text,status:'STATISTICAL_CANDIDATE_ONLY',evidence:context.map(({id,documentId,score})=>({id,documentId,score})),overlap:measureNovelty(text,context.map(b=>b.text).join('\n')),semantic:'UNVERIFIED',officialAdmission:false};
}
