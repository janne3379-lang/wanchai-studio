// Local statistical model; no external weights or services.
export function trainCorpus(texts,{order=5}={}){
 if(!Array.isArray(texts)||!Number.isInteger(order)||order<1||order>12)throw Error('INVALID_CORPUS');
 const tables=Array.from({length:order+1},()=>new Map());
 for(const text of texts){
  if(typeof text!=='string')throw Error('INVALID_TEXT');
  for(const line of text.normalize('NFC').split(/\n+/).map(s=>s.trim()).filter(s=>s&&!/^[#*\-]/.test(s))){
   const chars=[...line,'\n'];
   for(let i=0;i<chars.length;i++)for(let k=0;k<=Math.min(order,i);k++){
    const key=chars.slice(i-k,i).join('');
    const counts=tables[k].get(key)??new Map();
    counts.set(chars[i],(counts.get(chars[i])??0)+1);tables[k].set(key,counts);
   }
  }
 }
 return {order,tables};
}
export function sampleCorpus(model,{seed='',limit=500,random=Math.random}={}){
 if(!Number.isInteger(limit)||limit<1||limit>50000)throw Error('INVALID_LIMIT');
 const chars=[...seed],start=chars.length;
 for(let i=0;i<limit;i++){
  let counts;
  for(let k=Math.min(model.order,chars.length);k>=0;k--){
   counts=model.tables[k].get(chars.slice(chars.length-k).join(''));if(counts?.size)break;
  }
  if(!counts?.size)break;
  let n=random()*[...counts.values()].reduce((a,b)=>a+b,0);
  let next;for(const [c,w] of counts){n-=w;if(n<0){next=c;break;}}
  if(next===undefined)break;
  chars.push(next);
 }
 return chars.slice(start).join('');
}
export function measureNovelty(candidate,source,{window=30}={}){
 const a=[...candidate],b=[...source],known=new Set();
 for(let i=0;i+window<=b.length;i++)known.add(b.slice(i,i+window).join(''));
 let copied=0,total=0;for(let i=0;i+window<=a.length;i++){total++;if(known.has(a.slice(i,i+window).join('')))copied++;}
 return {window,total,copied,ratio:total?copied/total:null,semantic:'UNVERIFIED'};
}
