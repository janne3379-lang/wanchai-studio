import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {particle} from './korean-realizer.mjs';
import {realizeStoryParagraph} from './story-paragraph.mjs';
export function connectNarrative(entries){
 const out=[];
 for(const e of entries){
  const s={...e,sourceBeatIds:[...e.sourceBeatIds],originals:[e.text]};
  const prev=out.at(-1),prefix=particle(e.actor,'topic')+' ';
  const safe=prev&&prev.actor===e.actor&&prev.kind==='action'&&e.kind==='action'&&!prev.dialogue&&!e.dialogue&&!prev.boundary&&!e.boundary&&prev.originals.length===1&&e.text.startsWith(prefix)&&prev.text.endsWith('했다.')&&e.text.endsWith('.')&&prev.text.startsWith(prefix)&&!/[“”"\n]/.test(prev.text+e.text);
  if(safe){
   prev.text=prev.text.slice(0,-3)+'하고 '+e.text.slice(prefix.length);
   prev.sourceBeatIds.push(...s.sourceBeatIds);prev.originals.push(e.text);
  }else out.push(s);
 }
 return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const entries=[
 ['나즈나','task','bag'],['나즈나','task','list'],['사쿠','task','map'],['사쿠','task','bag'],['나즈나','move','버스 정류장'],['나즈나','task','list']
].flatMap(([actor,action,target],i)=>realizeStoryParagraph({paragraphs:[{beat:{id:'b'+i,kind:'action',actor,action,target}}]},{taskLabels:{bag:'가방',list:'명단',map:'지도'},taskActions:{bag:'정리',list:'확인',map:'점검'}}).sentences.map(s=>({...s,actor,kind:'action'})));
const out=connectNarrative(entries);
const checks={trace:JSON.stringify(out.flatMap(s=>s.sourceBeatIds))===JSON.stringify(entries.flatMap(s=>s.sourceBeatIds)),order:JSON.stringify(out.flatMap(s=>s.originals))===JSON.stringify(entries.map(s=>s.text)),sameActor:out[0].text==='나즈나는 가방을 정리하고 명단을 확인했다.',actorChange:out[1].text.startsWith('사쿠는 '),dialogue:connectNarrative([{...entries[0],dialogue:true},{...entries[1]}]).length===2,boundary:connectNarrative([entries[0],{...entries[1],boundary:true}]).length===2,unsupported:connectNarrative([{...entries[0],text:'나즈나는 잠시 쉬었다.'},entries[1]]).length===2};
console.log('CONNECTION_REPORT '+JSON.stringify({checks,input:entries.length,output:out.length,text:out.map(s=>s.text).join(' '),semantic:'UNVERIFIED'}));
assert.ok(Object.values(checks).every(Boolean));

}
