import {indexCorpus,retrieveContext} from './corpus-context.mjs';
import {deduplicateDocuments} from './corpus-sentence.mjs';
export function buildStoryCorpus(documents){return indexCorpus(deduplicateDocuments(documents));}
export function retrieveEventContext(index,event,{taskLabels={},taskActions={},exclude=[],limit=8}={}){
 const action=({move:'이동',meet:'만남',rest:'휴식',task:taskActions[event.target]??'업무'})[event.type];
 if(!action||!event.actor)return [];
 const target=taskLabels[event.target]??(event.type==='task'?'':event.target??'');
 const query=[event.actor,action,target].filter(Boolean).join(' ');
 return retrieveContext(index,query,{exclude,limit:80}).filter(b=>b.text.includes(event.actor)&&(!target||b.text.includes(target))).slice(0,limit).map(b=>({id:b.id,documentId:b.documentId,score:b.score,role:'STYLE_REFERENCE_ONLY'}));
}
