import {particle} from './korean-realizer.mjs';
const label=(map,key)=>typeof map[key]==='string'&&map[key].trim()?map[key]:null;
export function realizeStoryParagraph(scene,{taskLabels={},factLabels={},history=[]}={}){
 const sentences=[],omitted=[],used=new Set(history);
 let previousActor=null;
 const emit=(beat,variants)=>{
  const text=variants.find(v=>!used.has(v));
  if(!text){omitted.push({beatId:beat.id,reason:'REPEATED_SURFACE'});return;}
  used.add(text);sentences.push({text,beatId:beat.id});previousActor=beat.actor;
 };
 for(const p of scene.paragraphs){
  const b=p.beat,a=particle(b.actor,'topic'),target=b.target;
  if(b.kind==='action'){
   if(b.action==='move')emit(b,[a+' '+particle(target,'direction')+' 향했다.',a+' '+target+' 쪽으로 이동했다.']);
   else if(b.action==='meet')emit(b,[a+' '+particle(target,'with')+' 만났다.',a+' '+particle(target,'object')+' 마주했다.']);
   else if(b.action==='rest')emit(b,[a+' 잠시 쉬었다.',a+' 잠깐 휴식을 취했다.']);
   else if(b.action==='task'&&label(taskLabels,target)){const t=particle(label(taskLabels,target),'object');emit(b,[a+' '+t+' 처리했다.',a+' '+t+' 수행했다.']);}
   else omitted.push({beatId:b.id,reason:'UNSUPPORTED_ACTION'});
  }else if(b.kind==='movement'&&b.from!==b.to){
   emit(b,[b.actor+'의 이동 경로는 '+b.from+'에서 '+b.to+'까지였다.',particle(b.actor,'topic')+' '+b.from+'에서 출발했다.']);
  }else if(b.kind==='emotion'&&b.from!==b.to){
   emit(b,[a+' 감정의 변화를 느꼈다. '+b.from+'에서 '+b.to+' 상태로 바뀌었다.',b.actor+'의 감정은 '+b.from+'에서 '+b.to+' 상태로 바뀌었다.']);
  }else if(b.kind==='precondition'&&label(factLabels,b.fact)){
   emit(b,[label(factLabels,b.fact)+' 상태가 이미 확인되어 있었다.']);
  }else if(b.kind==='fact_added'&&label(factLabels,b.fact)){
   emit(b,[label(factLabels,b.fact)+' 상태가 성립했다.']);
  }else if(b.kind==='fact_removed'&&label(factLabels,b.fact)){
   emit(b,[label(factLabels,b.fact)+' 상태는 더 이상 유지되지 않았다.']);
  }else if(b.kind!=='reaction_opportunity'){
   omitted.push({beatId:b.id,reason:'NO_NATURAL_REALIZATION'});
  }
  for(const r of p.reactions??[]){
   if(r.beatId!==b.id||r.actor!==b.actor||!r.dialogue)continue;
   emit(b,previousActor===r.actor?['“'+r.dialogue+'”','“'+r.dialogue+'” '+particle(r.actor,'subject')+' 말했다.']:[particle(r.actor,'topic')+' 말했다. “'+r.dialogue+'”','“'+r.dialogue+'” '+particle(r.actor,'subject')+' 말했다.']);
  }
 }
 return {text:sentences.map(s=>s.text).join(' '),sentences,omitted,semantic:'UNVERIFIED',officialAdmission:false};
}
