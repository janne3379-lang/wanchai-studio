import {pathToFileURL} from 'node:url';
import {realizeStoryParagraph} from './story-paragraph.mjs';
import {spawnSync} from 'node:child_process';
export function polishParagraphs(paragraphs,checkpoint){
 const input=paragraphs.flatMap(p=>p.sentences.map(s=>s.text));
 const proc=spawnSync('python',['engine/polish_narrative.py',checkpoint],{input:JSON.stringify(input),encoding:'utf8',maxBuffer:8*1024*1024});
 if(proc.status!==0)throw Error(proc.stderr||'Polisher failed');
 const output=JSON.parse(proc.stdout);
 if(output.length!==input.length)throw Error('Sentence count changed');
 let i=0;
 return paragraphs.map(p=>{const sentences=p.sentences.map(s=>({...s,text:output[i++]}));return {...p,sentences,text:sentences.map(s=>s.text).join(' '),semantic:'UNVERIFIED',officialAdmission:false};});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const specs=[['나즈나','move','완차이서','숙소'],['나즈나','task','bag'],['나즈나','meet','사쿠'],['사쿠','task','list'],['나즈나','move','버스 정류장','완차이서'],['사쿠','rest','']];
 const paragraphs=specs.map(([actor,action,target,from],i)=>realizeStoryParagraph({paragraphs:[{beat:{id:'b'+i,kind:'action',actor,action,target}},...(from?[{beat:{id:'m'+i,kind:'movement',actor,from,to:target}}]:[])]},{taskLabels:{bag:'가방',list:'명단'},taskActions:{bag:'정리',list:'확인'}}));
 const out=polishParagraphs(paragraphs,process.argv[2]);
 const trace=out.every((p,i)=>JSON.stringify(p.sentences.map(({text,...s})=>s))===JSON.stringify(paragraphs[i].sentences.map(({text,...s})=>s)));
 const unchanged=out.filter((p,i)=>p.text===paragraphs[i].text).length;
 console.log('NARRATIVE_REPORT '+JSON.stringify({trace,paragraphs:out.length,unchanged,characters:out.map(p=>p.text).join('\n\n').length,text:out.map(p=>p.text).join('\n\n'),semantic:'UNVERIFIED'}));
 if(!trace||out.length!==6||unchanged/6<.95)process.exitCode=1;
}
