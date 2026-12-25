// Deterministic core: no network, model, or external dependencies.
export function inspectPart(text,{min=3900,max=4700,paragraphs=null,required=[]}={}){
 if(typeof text!=='string')throw new TypeError('text required');
 const cp=[...text].length, blocks=text.split(/\n\s*\n/).filter(x=>x.trim());
 const issues=[];
 if(cp<min||cp>max)issues.push({code:'LENGTH',cp,min,max});
 if(paragraphs!==null&&blocks.length!==paragraphs)issues.push({code:'PARAGRAPHS',actual:blocks.length});
 for(const term of required)if(!text.includes(term))issues.push({code:'LITERAL_MISSING',term});
 const seen=new Map();
 blocks.forEach((b,i)=>{const key=b.trim().replace(/\s+/g,' ');if([...key].length>=40&&seen.has(key))issues.push({code:'EXACT_DUPLICATE',first:seen.get(key),second:i});else seen.set(key,i);});
 return {cp,issues,status:issues.length?'VIOLATION':'STRUCTURAL_PASS_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
export function applyEdits(text,edits){
 const chars=[...text], sorted=[...edits].sort((a,b)=>a.start-b.start);
 let cursor=0,out='';
 for(const e of sorted){
  if(!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.start<cursor||e.end<e.start||e.end>chars.length||typeof e.before!=='string'||typeof e.after!=='string')throw Error('INVALID_EDIT');
  if(chars.slice(e.start,e.end).join('')!==e.before)throw Error('STALE_EDIT');
  out+=chars.slice(cursor,e.start).join('')+e.after;cursor=e.end;
 }
 return out+chars.slice(cursor).join('');
}
export function checkTimeline(events){
 const issues=[];
 for(let i=0;i<events.length;i++){
  const e=events[i];if(!Number.isFinite(e.time)||typeof e.person!=='string'||typeof e.place!=='string')throw Error('INVALID_EVENT');
  for(let j=0;j<i;j++){const p=events[j];if(p.person===e.person&&p.time===e.time&&p.place!==e.place)issues.push({code:'SIMULTANEOUS_LOCATIONS',first:j,second:i});}
 }
 return {issues,scope:'EXPLICIT_EVENT_DATA_ONLY',semantic:'UNVERIFIED'};
}
