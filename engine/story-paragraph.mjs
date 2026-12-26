import {particle} from './korean-realizer.mjs';
const label=(map,key)=>typeof map[key]==='string'&&map[key].trim()?map[key]:null;
export function realizeStoryParagraph(scene,{taskLabels={},taskActions={},factLabels={},history=[]}={}){
 const sentences=[],omitted=[],used=new Set(history);
 let previousActor=null;
 const emit=(beat,variants,related=[])=>{
  const text=variants.find(v=>!used.has(v));
  if(!text){omitted.push({beatId:beat.id,reason:'REPEATED_SURFACE'});return;}
  used.add(text);sentences.push({text,beatId:beat.id,sourceBeatIds:[beat.id,...related]});previousActor=beat.actor;
 };
 for(const p of scene.paragraphs){
  const b=p.beat,a=particle(b.actor,'topic'),target=b.target;
  const movement=scene.paragraphs.map(x=>x.beat).find(x=>x.kind==='movement'&&x.actor===b.actor&&x.to===target&&x.from!==x.to);
  if(b.kind==='action'){
   if(b.action==='move')emit(b,movement?[a+' '+movement.from+'에서 나와 '+particle(target,'direction')+' 향했다.',a+' '+movement.from+'에서 '+target+' 쪽으로 이동했다.']:[a+' '+particle(target,'direction')+' 향했다.',a+' '+target+' 쪽으로 이동했다.'],movement?[movement.id]:[]);
   else if(b.action==='meet')emit(b,[a+' '+particle(target,'with')+' 만났다.',a+' '+particle(target,'object')+' 마주했다.']);
   else if(b.action==='rest')emit(b,[a+' 잠시 쉬었다.',a+' 잠깐 휴식을 취했다.']);
   else if(b.action==='task'&&label(taskLabels,target)){const t=particle(label(taskLabels,target),'object');const action=taskActions[target];const verbs={확인:['확인했다.','살폈다.'],정리:['정리했다.','챙겼다.'],점검:['점검했다.','살펴보았다.'],완료:['마쳤다.','끝냈다.']};emit(b,(verbs[action]??['처리했다.','수행했다.']).map(v=>a+' '+t+' '+v));}
   else omitted.push({beatId:b.id,reason:'UNSUPPORTED_ACTION'});
  }else if(b.kind==='movement'&&b.from!==b.to){
   if(!scene.paragraphs.some(x=>x.beat.kind==='action'&&x.beat.action==='move'&&x.beat.actor===b.actor&&x.beat.target===b.to))emit(b,[particle(b.actor,'topic')+' '+b.from+'에서 '+particle(b.to,'direction')+' 이동했다.']);
  }else if(b.kind==='emotion'&&b.from!==b.to){
   emit(b,[b.actor+'의 감정은 '+b.from+'에서 '+b.to+' 상태로 바뀌었다.',a+' '+b.from+' 상태에서 '+b.to+' 상태로 바뀌었다.']);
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
   if(b.kind==='action'&&b.action==='task'&&taskActions[target])continue;
   emit(b,previousActor===r.actor?['“'+r.dialogue+'”','“'+r.dialogue+'” '+particle(r.actor,'subject')+' 말했다.']:[particle(r.actor,'topic')+' 말했다. “'+r.dialogue+'”','“'+r.dialogue+'” '+particle(r.actor,'subject')+' 말했다.']);
  }
 }
 return {text:sentences.map(s=>s.text).join(' '),sentences,omitted,semantic:'UNVERIFIED',officialAdmission:false};
}
