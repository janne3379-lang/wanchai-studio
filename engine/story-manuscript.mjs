import {planChapters} from './story-chapter-plan.mjs';
import {particle} from './korean-realizer.mjs';
import {layoutManuscript} from './manuscript-layout.mjs';
export function generateStoryManuscript(initial,{planning={},taskLabels={},layout}={}){
 const plan=planChapters(initial,{...planning,chapterCount:11});
 const parts=[],unsupported=[];
 for(const chapter of plan.chapters){
  const paragraphs=[];
  for(const scene of chapter.scenes){
   const e=scene.event,a=particle(e.actor,'topic');
   let line;
   if(e.type==='move')line=a+' '+e.target+'(으)로 이동했다.';
   else if(e.type==='meet')line=a+' '+particle(e.target,'with')+' 만났다.';
   else if(e.type==='rest')line=a+' 잠시 쉬었다.';
   else if(e.type==='task'&&typeof taskLabels[e.target]==='string'&&taskLabels[e.target].trim())line=a+' '+particle(taskLabels[e.target],'object')+' 처리했다.';
   else {unsupported.push(e.id);continue;}
   if(e.type==='move')line=a+' '+e.target+' 쪽으로 이동했다.';
   const dialogue=scene.paragraphs.flatMap(p=>p.reactions).filter(r=>r.dialogue).map(r=>particle(r.actor,'topic')+' 말했다. “'+r.dialogue+'”');
   paragraphs.push([line,...dialogue].join(' '));
  }
  parts.push(paragraphs.join('\n\n'));
 }
 const paragraphs=parts.flatMap(p=>p.split('\n\n')).filter(Boolean);
 const unique=new Set(paragraphs).size,ratio=paragraphs.length?unique/paragraphs.length:0;
 const report={planStatus:plan.status,chapters:parts.length,paragraphs:paragraphs.length,unique,ratio,unsupported,semantic:'UNVERIFIED',officialAdmission:false};
 let manuscript=null;
 if(layout&&parts.length===11&&parts.every(Boolean)&&!unsupported.length)manuscript=layoutManuscript({...layout,parts});
 return {plan,parts,manuscript,report:{...report,structure:manuscript?.result??null,status:'BLOCKED_CAPABILITY',autonomousLongFiction:'NOT_DEMONSTRATED'}};
}
