import assert from 'node:assert/strict';
import {realizeInteractions} from './narrative-interaction.mjs';
import {describeSpace} from './narrative-space.mjs';
import {particle} from './korean-realizer.mjs';
import {createStoryState} from './story-state.mjs';
import {searchStoryArc} from './story-arc-search.mjs';
import {realizeCausalArc} from './narrative-causal.mjs';
import {connectNarrative} from './narrative-connect.mjs';
import {polishParagraphs} from './narrative-polish.mjs';
export function generateScene(initial,planning,options,checkpoint){
 const arc=searchStoryArc(initial,planning);
 const raw=realizeCausalArc(initial,arc.events,options);
 const entries=raw.paragraphs.flatMap(p=>p.sentences.map(s=>{
  const b=p.beats.find(b=>b.id===s.beatId);
  return {...s,actor:b.actor,kind:b.kind,eventId:p.eventId,dialogue:s.text.includes('“'),boundary:b.kind!=='action'};
 }));
 // Vary only licensed task predicates; preserve object and actor.
 const counts=new Map();
 const variants={확인:['확인했다.','확인해 보았다.'],점검:['점검했다.','점검해 보았다.'],정리:['정리했다.','정리해 두었다.']};
 for(const e of entries){
  const b=raw.paragraphs.find(p=>p.eventId===e.eventId)?.beats.find(b=>b.id===e.beatId);
  const action=b?.action==='task'&&options.taskActions?.[b.target];
  if(!variants[action]||e.dialogue)continue;
  const n=counts.get(action)??0;counts.set(action,n+1);
  // Keep first clause conjugation compatible with the existing composer.
  if(n%2===1&&e.text.endsWith(variants[action][0])){
   e.text=e.text.slice(0,-variants[action][0].length)+variants[action][1];
   e.lexicalVariant=true;
  }
 }
 const connected=connectNarrative(entries);
 // Preserve verified prerequisite links at sentence boundaries, without asserting motives.
 const byEvent=new Map(raw.paragraphs.map(p=>[p.eventId,p]));
 const links=['그 뒤','이어서','다음으로'];
 const events=new Map(arc.events.map(e=>[e.id,e]));
 let linkIndex=0;
 for(let i=0;i<connected.length;i++){
  const e=connected[i],p=byEvent.get(e.eventId);
  if(i>0&&e.eventId!==connected[i-1].eventId&&p.relation==='PREREQUISITE_SEQUENCE'&&!e.dialogue){
   const previous=connected[i-1];
   const source=arc.events.find(v=>p.evidence.includes(v.id)&&v.actor!==e.actor&&v.type==='task'&&options.taskLabels?.[v.target]);
   const action=source&&options.taskActions?.[source.target];
   const endings={확인:'확인한 뒤',정리:'정리한 뒤',점검:'점검한 뒤',완료:'마친 뒤'};
   if(source&&endings[action]){
    e.connector=previous.sourceBeatIds.some(id=>raw.paragraphs.find(p=>p.eventId===source.id)?.beats.some(b=>b.id===id))?'그 작업을 마친 뒤,':particle(source.actor,'subject')+' '+particle(options.taskLabels[source.target],'object')+' '+endings[action]+',';
    if(e.connector==='그 작업을 마친 뒤,'){
     // A chronological sequence needs no overt connective at every boundary.
     const n=linkIndex++;
     e.connector=n%3===0?'이어서':n%3===1?'':'뒤이어';
     e.anaphoric=true;
    }
    e.linkEvidence=source.id;
   }else e.connector=connected[i-1].actor===e.actor?'':links[linkIndex++%links.length];
   if(e.connector&&connected.slice(0,i).filter(x=>x.connector).at(-1)?.connector===e.connector)e.connector='';
   if(e.connector)e.text=e.connector+' '+e.text;
  }
 }
 // Realize location from the actual initial state, not invented sensory details.
 const first=connected[0],a=initial.actors.find(a=>a.id===first.actor);
 if(a&&first.text.startsWith(particle(a.id,'topic')+' ')){
  first.text=first.text.replace(particle(a.id,'topic')+' ',particle(a.id,'topic')+' '+a.place+'에서 ');
  first.locationEvidence={actor:a.id,place:a.place};
 }
 const polished=polishParagraphs([{sentences:connected}],checkpoint)[0].sentences;
 const text=polished.map(s=>s.text).join(' ');
 return {arc,raw,entries,connected,polished,text};
}
const actor='민서',other='준호',place='자료실';
const labels=['인수인계 명단','오전 접수 서류','미처리 요청 목록','보관함 열쇠','서류 분류표','반납 예정 자료','대출 기록','자료실 출입 기록','오후 방문 일정','예약 신청서','분실 신고 목록','반납 확인서','업무용 가방','회의 자료','전달할 안내문','수신 확인 목록','자료 보관 위치','문서 번호 목록','인수인계 서류','업무 마감 기록','내일 업무 일정','개인 소지품','최종 점검표','업무 인수인계'];
const tasks=labels.map((label,i)=>({actor:i%4<2?actor:other,place,fact:'t'+i,requires:i?['t'+(i-1)]:['met:'+JSON.stringify([actor,other].sort())],cost:1}));
const initial=createStoryState({actors:[actor,other].map(id=>({id,place,energy:100,emotion:'평온'})),places:[place],goals:tasks.map(t=>({actor:t.actor,fact:t.fact}))});
const options={profiles:[actor,other].map(id=>({actor:id,register:'casual',temperament:'reserved',relationships:[{actor:id===actor?other:actor,kind:'peer'}]})),taskLabels:Object.fromEntries(tasks.map((t,i)=>[t.fact,labels[i]])),taskActions:Object.fromEntries(tasks.map((t,i)=>[t.fact,i===23?'완료':['확인','정리','점검'][i%3]]))};
const s=generateScene(initial,{tasks,maxEvents:40},options,process.argv[2]);
const ids=x=>x.flatMap(e=>e.sourceBeatIds);
const checks={length:[...s.text].length>=500,goal:s.arc.status==='GOALS_REACHED',trace:JSON.stringify(ids(s.entries))===JSON.stringify(ids(s.polished)),eventCoverage:s.arc.events.every(e=>s.entries.some(x=>x.eventId===e.id)),unique:new Set(s.polished.map(x=>x.text)).size===s.polished.length,dialogue:s.entries.filter(x=>x.dialogue).length>0&&s.entries.filter(x=>x.dialogue).every(x=>s.polished.some(y=>y.text===x.text&&y.actor===x.actor)),preservation:s.connected.filter((x,i)=>x.text===s.polished[i].text).length/Math.max(1,s.connected.length)>=.95,composition:s.connected.length<s.entries.length,eventCount:s.arc.events.length===25,linked:s.connected.filter(x=>x.connector).length>0&&s.connected.every((x,i)=>!x.connector||s.polished[i].text.startsWith(x.connector+' ')),location:s.polished[0].text.includes(place+'에서'),groundedTransitions:s.connected.filter(x=>x.linkEvidence).length>=5&&s.connected.every(x=>!x.linkEvidence||s.raw.paragraphs.find(p=>p.eventId===x.eventId).evidence.includes(x.linkEvidence))};
console.log('SCENE_REPORT '+JSON.stringify({checks,characters:[...s.text].length,events:s.arc.events.length,groundedTransitions:s.connected.filter(x=>x.linkEvidence).length,connectors:s.connected.filter(x=>x.connector).length,inputSentences:s.entries.length,outputSentences:s.polished.length,text:s.text,semantic:'UNVERIFIED',fixture:'synthetic predefined tasks'}));
// Record unmet quality gates without disguising them as successful literary acceptance.
console.log('SCENE_GATE '+(Object.values(checks).every(Boolean)?'FUNCTIONAL_PASS_ONLY':'BLOCKED'));
const quality={duplicateActionReferences:s.connected.filter(x=>x.linkEvidence&&!x.anaphoric).length,anaphoricTransitions:s.connected.filter(x=>x.anaphoric).length,distinctConnectors:new Set(s.connected.map(x=>x.connector).filter(Boolean)).size};
console.log('QUALITY_REPORT '+JSON.stringify({quality,checks:{reducedRepetition:quality.duplicateActionReferences<11,trace:checks.trace,dialogue:checks.dialogue,coverage:checks.eventCoverage,diversity:quality.distinctConnectors>=2},semantic:'UNVERIFIED'}));

const style={variants:s.entries.filter(x=>x.lexicalVariant).length,implicitLinks:s.connected.filter(x=>x.linkEvidence&&!x.connector).length,explicitLinks:s.connected.filter(x=>x.connector).length,doubleTopic:(s.text.match(/그 다음에는\s+\S+[은는]\s/g)??[]).length,postCoverage:s.arc.events.every(e=>s.polished.some(x=>x.sourceBeatIds.some(id=>s.raw.paragraphs.find(p=>p.eventId===e.id)?.beats.some(b=>b.id===id))))};
console.log('STYLE_REPORT '+JSON.stringify({style,checks:{variation:style.variants>=5,lessConnectors:style.explicitLinks<12,doubleTopic:style.doubleTopic===0,trace:checks.trace,dialogue:checks.dialogue,coverage:style.postCoverage,noDuplicate:quality.duplicateActionReferences===0},semantic:'UNVERIFIED'}));

const overt=s.polished.filter(x=>x.connector).map(x=>x.connector);
const grammarErrors=s.text.match(/\S+[을를]\s+정리를\s+마쳤다/g)??[];
const repair={grammar:grammarErrors.length===0,connectorReduction:overt.length<12,adjacentConnectorRepeat:overt.every((x,i)=>i===0||x!==overt[i-1]),length:checks.length,trace:checks.trace,dialogue:checks.dialogue,coverage:style.postCoverage,noDuplicate:quality.duplicateActionReferences===0};
console.log('REPAIR_REPORT '+JSON.stringify({checks:repair,grammarErrors,explicitLinks:overt.length,semantic:'UNVERIFIED',scope:'targeted regression only'}));

const spatialInitial=createStoryState({actors:[{id:'민서',place:'자료실',energy:100,emotion:'평온'},{id:'준호',place:'현관',energy:100,emotion:'평온'}],places:['자료실','복도','현관'],facts:['shelf','clock','bench'],goals:[{actor:'민서',fact:'done'}]});
const spatialOptions={taskLabels:{done:'방문 기록'},taskActions:{done:'확인'},profiles:options.profiles};
const spatialArc=searchStoryArc(spatialInitial,{links:[{from:'자료실',to:'복도'},{from:'복도',to:'현관'}],tasks:[{actor:'민서',place:'현관',fact:'done',requires:['met:'+JSON.stringify(['민서','준호'].sort())],cost:1}],maxEvents:12});
const spatialRaw=realizeCausalArc(spatialInitial,spatialArc.events,spatialOptions);
const features={'자료실':[{object:'책장',relation:'있다',fact:'shelf'}],'복도':[{object:'벽시계',relation:'걸려 있다',position:'복도 벽',fact:'clock'},{object:'화분',relation:'있다',fact:'absent'}],'현관':[{object:'긴 의자',relation:'놓여 있다',fact:'bench'}]};
const spatial=describeSpace(spatialInitial,spatialArc.events,spatialRaw.paragraphs,features);
const desc=spatial.segments.flatMap(x=>x.descriptions);
const spatialChecks={goal:spatialArc.status==='GOALS_REACHED',movement:spatial.segments.filter(x=>x.from!==x.to).length===2,location:spatial.state.actors.find(x=>x.id==='민서').place==='현관',grounding:desc.every(d=>spatialInitial.facts.includes(d.fact)&&features[d.place].some(f=>f.fact===d.fact)),environment:desc.some(d=>d.fact==='clock')&&desc.some(d=>d.fact==='bench'),noInvented:!spatial.text.includes('화분'),unique:new Set(desc.map(d=>d.fact)).size===desc.length,events:spatial.segments.length===spatialArc.events.length&&spatial.segments.every((x,i)=>x.text===spatialRaw.paragraphs[i].text),dialogue:spatialRaw.paragraphs.some(p=>p.text.includes('“'))&&spatialRaw.paragraphs.every(p=>spatial.text.includes(p.text))};
console.log('SPACE_REPORT '+JSON.stringify({checks:spatialChecks,characters:[...spatial.text].length,events:spatial.segments.length,descriptions:desc,text:spatial.text,semantic:'UNVERIFIED',fixture:'synthetic structured environment'}));

const socialInitial=createStoryState({actors:[{id:'민서',place:'자료실',energy:100,emotion:'불안'},{id:'준호',place:'자료실',energy:100,emotion:'평온'},{id:'수진',place:'현관',energy:100,emotion:'평온'}],places:['자료실','현관'],goals:[{actor:'민서',fact:'verified'},{actor:'준호',fact:'ready'}]});
const socialEvents=[{id:'verify',actor:'민서',type:'task',target:'verified',add:['verified'],emotion:'안도',cost:1},{id:'ready',actor:'준호',type:'task',target:'ready',requires:['verified'],add:['ready'],causes:['verify'],cost:1}];
const socialOptions={taskLabels:{verified:'방문 기록',ready:'인수인계 준비'},taskActions:{verified:'확인',ready:'완료'},profiles:[{actor:'민서',register:'formal',temperament:'reserved',relationships:[{actor:'준호',kind:'superior'}]},{actor:'준호',register:'casual',temperament:'reserved',relationships:[{actor:'민서',kind:'peer'}]}],reports:[{fact:'verified',listener:'준호'},{fact:'ready',listener:'민서'},{fact:'verified',listener:'수진'},{fact:'missing',listener:'준호'}]};
const socialRaw=realizeCausalArc(socialInitial,socialEvents,socialOptions);
const social=realizeInteractions(socialInitial,socialEvents,socialRaw.paragraphs,socialOptions);
const socialAdds=social.segments.flatMap(s=>s.additions),reports=socialAdds.filter(a=>a.kind==='report'),emotions=socialAdds.filter(a=>a.kind==='emotion');
const socialChecks={emotion:emotions.length===1&&emotions[0].actor==='민서'&&social.state.actors[0].emotion==='안도',formal:reports.some(r=>r.actor==='민서'&&r.register==='formal'&&r.text.includes('확인했습니다.')),casual:reports.some(r=>r.actor==='준호'&&r.register==='casual'&&r.text.includes('마쳤어.')),recipient:reports.length===2&&reports.every(r=>r.actor!==r.listener),remoteBlocked:!reports.some(r=>r.listener==='수진'),factGrounding:reports.every(r=>socialEvents.find(e=>e.id===r.eventId).add.includes(r.fact)),missingBlocked:!reports.some(r=>r.fact==='missing'),eventCoverage:social.segments.length===socialEvents.length&&socialEvents.every(e=>social.segments.some(s=>s.eventId===e.id)),emotionTrace:emotions.every(a=>socialRaw.paragraphs.some(p=>p.beats.some(b=>b.id===a.beatId&&b.kind==='emotion'))),noGenericDuplicate:!social.text.includes('상태로 바뀌었다')};
console.log('INTERACTION_REPORT '+JSON.stringify({checks:socialChecks,characters:[...social.text].length,text:social.text,additions:socialAdds,semantic:'UNVERIFIED',fixture:'explicit synthetic events and report intents'}));

 // Integrate both realization modules against one shared event history.
for(const count of [24,48]){
 const names=['민서','준호'],rooms=['자료실','복도','현관'];
 const initial=createStoryState({actors:names.map(id=>({id,place:rooms[0],energy:100,emotion:'평온'})),places:rooms,facts:['shelf','clock','bench'],goals:Array.from({length:count},(_,i)=>({actor:names[i%2],fact:'job'+i}))});
 const events=[],taskLabels={},taskActions={},reports=[];
 for(let i=0;i<count;i++){
  const actor=names[i%2],room=rooms[Math.floor(i/(count/3))];
  if(i===count/3||i===2*count/3)for(const a of names)events.push({id:'move'+i+a,actor:a,type:'move',target:room,destination:room,cost:5});
  const fact='job'+i;
  taskLabels[fact]=i<24?labels[i]:['오후','저녁'][Math.floor((i-24)/12)]+' '+labels[i-24];
  taskActions[fact]=['확인','정리','점검'][i%3];
  events.push({id:fact,actor,type:'task',target:fact,add:[fact],requires:i?['job'+(i-1)]:[],causes:i?['job'+(i-1)]:[],cost:1,...(i===0?{emotion:'긴장'}:i===count-2?{emotion:'안도'}:{})});
  if(i%8===3)reports.push({fact,listener:names[1-i%2]});
 }
 const opts={profiles:options.profiles,taskLabels,taskActions,reports};
 const raw=realizeCausalArc(initial,events,opts);
 const interaction=realizeInteractions(initial,events,raw.paragraphs,opts);
 const space=describeSpace(initial,events,interaction.segments,features);
 const sentences=space.segments.flatMap(s=>[s.text,...s.descriptions.map(d=>d.text)]).filter(Boolean);
 const text=space.text;
 const checks={length:[...text].length>=(count===24?500:1000),goals:initial.goals.every(g=>space.state.facts.includes(g.fact)),eventCoverage:space.segments.length===events.length&&space.segments.every((s,i)=>s.eventId===events[i].id),space:space.segments.flatMap(s=>s.descriptions).length>=2,emotion:interaction.segments.flatMap(s=>s.additions).filter(a=>a.kind==='emotion').length===2,dialogue:interaction.segments.flatMap(s=>s.additions).filter(a=>a.kind==='report').length===reports.length,unique:new Set(sentences).size===sentences.length,location:space.state.actors.every(a=>a.place==='현관'),noInvented:!text.includes('화분')};
 console.log('COMBINED_REPORT '+JSON.stringify({count,checks,characters:[...text].length,events:events.length,text,semantic:'UNVERIFIED',fixture:'explicit synthetic event sequence; not autonomous planning'}));
}

 // Distinct objects, no temporal prefix expansion. Explicit fixture, not autonomous invention.
const groups=[
['출입 허가증','방문자 신분증','출입문 잠금장치','비상 연락망','당직 교대표','분실물 접수증','보안 경보 기록','외부 차량 등록증','우편물 수령증','방문 목적 기록','안내 데스크 전화기','출입 통제 단말기'],
['문서 보존 기한','기밀 문서 봉인','폐기 승인서','문서 이관 신청서','자료 열람 권한','기록물 색인','전자 문서 백업','보존 상자 식별표','문서 반출 승인서','서고 온도 기록','기록물 훼손 신고서','자료 복구 요청서'],
['비상구 안내판','소화기 압력계','구급함 비품','비상 조명','전기 분전반','누수 신고서','환기 설비','승강기 검사표','시설 보수 요청서','비상 방송 장치','화재 감지기','대피 경로 안내도'],
['회의 참석자 명단','회의실 예약표','발표 자료','회의 안건','회의록 초안','의결 사항 기록','참석 확인서','업무 배정표','협조 요청 공문','결재 대기 문서','예산 집행 내역','물품 구매 신청서'],
['재고 수량 기록','납품 확인서','물품 검수표','장비 대여증','반납 장비 상태','수리 의뢰서','소모품 지급 기록','창고 배치도','물품 이동 승인서','폐품 처리 기록','공용 장비 사용표','재고 차이 보고서'],
['교육 참가 신청서','교육 일정표','강의실 배치표','교재 배부 기록','실습 장비 목록','교육 출석부','평가 결과표','수료 확인서','교육 만족도 설문','추가 교육 요청서','강사 연락처','교육 결과 보고서'],
['민원 접수 번호','민원 처리 기한','답변 초안','상담 예약 기록','처리 담당자 명단','이의 신청서','민원 이관 기록','답변 발송 기록','추가 자료 요청서','민원 종결 승인서','상담실 사용표','민원 통계 자료'],
['통신 장비 상태','내부 연락처 목록','전화 연결 기록','전산 장애 신고서','사용자 권한 목록','접속 오류 기록','보안 업데이트 내역','전산 점검 결과','데이터 복원 기록','장애 대응 절차서','서비스 재개 승인서','전산 인수인계 기록'],
['정산 영수증','지출 승인서','계약 변경 내역','거래처 연락망','대금 지급 기록','정산 차이 확인서','검수 완료 증명서','계약 종료 통지서','미지급금 목록','예산 잔액표','회계 감사 요청서','최종 정산 보고서']];
const distinct=groups.flat(),names=['민서','준호'],rooms=['자료실','복도','현관'];
const longInitial=createStoryState({actors:names.map(id=>({id,place:rooms[0],energy:100,emotion:'평온'})),places:rooms,facts:['shelf','clock','bench'],goals:distinct.map((_,i)=>({actor:names[i%2],fact:'long'+i}))});
const longEvents=[],longOpts={profiles:options.profiles,taskLabels:{},taskActions:{},reports:[]};
for(let i=0;i<distinct.length;i++){
 const actor=names[i%2],fact='long'+i;
 if(i===36||i===72)for(const a of names)longEvents.push({id:'longmove'+i+a,actor:a,type:'move',target:rooms[i/36],destination:rooms[i/36],cost:5});
 longOpts.taskLabels[fact]=distinct[i];longOpts.taskActions[fact]=/장치|압력계|설비|단말기|전화기|감지기|조명|장비 상태|분전반/.test(distinct[i])?'점검':/색인|목록|배치도|초안|발표 자료|안건|연락망/.test(distinct[i])?'정리':/최종 정산 보고서|인수인계 기록/.test(distinct[i])?'완료':'확인';
 longEvents.push({id:fact,actor,type:'task',target:fact,add:[fact],requires:i?['long'+(i-1)]:[],causes:i?['long'+(i-1)]:[],cost:1,...(i===0?{emotion:'긴장'}:i===106?{emotion:'안도'}:{})});
 if(i%12===11)longOpts.reports.push({fact,listener:names[1-i%2]});
}
const lr=realizeCausalArc(longInitial,longEvents,longOpts);
const li=realizeInteractions(longInitial,longEvents,lr.paragraphs,longOpts);
// A spoken report realizes the completed action once; retain other beats and provenance.
for(const s of li.segments){
 const report=s.additions.find(a=>a.kind==='report');
 if(!report)continue;
 const p=lr.paragraphs.find(p=>p.eventId===s.eventId);
 const action=p.beats.find(b=>b.kind==='action');
 const base=p.sentences.filter(x=>x.beatId!==action.id&&!s.additions.some(a=>a.beatId===x.beatId)).map(x=>x.text);
 s.text=[...base,...s.additions.map(a=>a.text)].join(' ');
 s.reportedActionBeat=action.id;
}
const ls=describeSpace(longInitial,longEvents,li.segments,features);
const longChecks={length:[...ls.text].length>=3000,uniqueObjects:new Set(distinct).size===distinct.length,timeConflict:!/(오후 오전|오후 오후|저녁 내일)/.test(ls.text),goals:longInitial.goals.every(g=>ls.state.facts.includes(g.fact)),events:ls.segments.length===longEvents.length,location:ls.state.actors.every(a=>a.place==='현관'),reportCoverage:li.segments.filter(s=>s.reportedActionBeat).length===longOpts.reports.length,reportNoDuplicate:li.segments.filter(s=>s.reportedActionBeat).every(s=>{const a=s.additions.find(a=>a.kind==='report');return s.text.split(longOpts.taskLabels[a.fact]).length===2}),environment:ls.segments.flatMap(s=>s.descriptions).length===3};
console.log('LONG_SCENE_REPORT '+JSON.stringify({checks:longChecks,characters:[...ls.text].length,events:longEvents.length,uniqueObjects:distinct.length,text:ls.text,semantic:'UNVERIFIED',fixture:'manually specified distinct tasks; repetitive predicate remains'}));

 // Surface variation licensed by the actual predicate; no new facts or padding.
const variantsByAction={확인:['확인했다.','확인해 보았다.','확인해 두었다.'],점검:['점검했다.','점검해 보았다.'],정리:['정리했다.','정리해 두었다.'],완료:['마쳤다.','끝냈다.']};
const usedActions=new Map();
for(const s of li.segments){
 const event=longEvents.find(e=>e.id===s.eventId);
 if(event.type!=='task'||s.reportedActionBeat)continue;
 const action=longOpts.taskActions[event.target],forms=variantsByAction[action];
 const n=usedActions.get(action)??0;usedActions.set(action,n+1);
 const base=forms[0],replacement=forms[n%forms.length];
 if(s.text.includes(base))s.text=s.text.replace(base,replacement);
 // Only remove repeated topic within the same actor's explicit emotion transition.
 const topic=particle(event.actor,'topic')+' ';
 if(s.text.startsWith(topic))s.text=s.text.replace('. '+topic+'긴장했다.','. 긴장했다.').replace('. '+topic+'안도했다.','. 안도했다.');
}
const improved=describeSpace(longInitial,longEvents,li.segments,features);
const forms=improved.text.match(/(?:확인했다|확인해 보았다|확인해 두었다|점검했다|점검해 보았다|정리했다|정리해 두었다|마쳤다|끝냈다)\./g)??[];
const freq=Object.fromEntries([...new Set(forms)].map(f=>[f,forms.filter(x=>x===f).length]));
const checksImproved={...longChecks,length:[...improved.text].length>=3000,diversity:Object.keys(freq).length>=4,concentration:Math.max(...Object.values(freq))/Math.max(1,forms.length)<.5,events:improved.segments.length===112,timeConflict:!/(오후 오전|오후 오후|저녁 내일)/.test(improved.text),reportNoDuplicate:li.segments.filter(s=>s.reportedActionBeat).every(s=>{const a=s.additions.find(a=>a.kind==='report');return s.text.split(longOpts.taskLabels[a.fact]).length===2})};
console.log('LONG_STYLE_REPORT '+JSON.stringify({checks:checksImproved,characters:[...improved.text].length,events:improved.segments.length,freq,text:improved.text,semantic:'UNVERIFIED',fixture:'same 112 scripted events with typed predicates and surface variation'}));

const {composeScene}=await import('./narrative-compose.mjs');
const composed=composeScene(longEvents,li.segments,lr.paragraphs);
const composedScene=describeSpace(longInitial,longEvents,composed,features);
const compositionChecks={length:[...composedScene.text].length>=3000,trace:composed.every((s,i)=>s.sourceEventIds[0]===longEvents[i].id),causal:composed.filter(s=>s.causalEvidence).every(s=>{const e=longEvents.find(e=>e.id===s.eventId),p=longEvents.find(e=>e.id===s.causalEvidence);return e.causes.includes(p.id)&&e.requires.some(f=>p.add.includes(f))}),causalCoverage:composed.filter(s=>s.causalEvidence).length>=90,goals:longInitial.goals.every(g=>composedScene.state.facts.includes(g.fact)),reports:composed.filter(s=>s.reportedActionBeat).length===9,environment:composedScene.segments.flatMap(s=>s.descriptions).length===3};
console.log('COMPOSITION_REPORT '+JSON.stringify({checks:compositionChecks,characters:[...composedScene.text].length,events:composed.length,causalLinks:composed.filter(s=>s.causalEvidence).length,text:composedScene.text,semantic:'UNVERIFIED'}));

const independentEvents=[{id:'a',actor:'지우',add:['key']},{id:'b',actor:'하늘',causes:['a'],requires:['key'],add:['door']},{id:'c',actor:'하늘',causes:['b'],requires:['door']},{id:'d',actor:'지우',causes:['a'],requires:['absent']}];
const independentSegments=[{eventId:'a',text:'지우는 열쇠를 찾았다.'},{eventId:'b',text:'하늘은 문을 열었다.'},{eventId:'c',text:'하늘은 내부를 확인했다. 안도했다.',additions:[{kind:'emotion',text:'하늘은 안도했다.'}]},{eventId:'d',text:'지우는 창문을 살폈다.'}];
const independent=composeScene(independentEvents,independentSegments,independentEvents.map(e=>({eventId:e.id})));
const connectors=composed.filter(s=>s.connector).length;
const grammarChecks={length:[...composedScene.text].length>=3000,grammar:!/(했다고|보았다고|두었다고) (긴장했다|안도했다)/.test(composedScene.text),connectorReduction:connectors<=25,trace:composed.length===112&&composed.every((s,i)=>s.sourceEventIds[0]===longEvents[i].id),causalCoverage:composed.filter(s=>s.causalEvidence).length===105,independentTrace:independent.every((s,i)=>s.eventId===independentEvents[i].id),independentCausal:independent[1].causalEvidence==='a'&&independent[2].causalEvidence==='b'&&!independent[3].causalEvidence,independentGrammar:independent[2].text.includes('확인했고 안도했다.'),independentNoInvented:independent[0].text===independentSegments[0].text&&independent[3].text===independentSegments[3].text};
console.log('COMPOSITION_REPAIR_REPORT '+JSON.stringify({checks:grammarChecks,characters:[...composedScene.text].length,connectors,independent,text:composedScene.text,semantic:'UNVERIFIED'}));

const {realizeObservations}=await import('./narrative-observation.mjs');
const oi=createStoryState({actors:[{id:'지우',place:'창고',energy:100,emotion:'평온'}],places:['창고','사무실'],facts:['doorClosed','lampOff'],goals:[{actor:'지우',fact:'doorOpen'}]});
const oe=[{id:'open',actor:'지우',type:'task',target:'doorOpen',requires:['doorClosed'],add:['doorOpen'],remove:['doorClosed'],cost:1},{id:'inspect',actor:'지우',type:'task',target:'checked',add:['checked'],cost:1}];
const os=[{eventId:'open',text:'지우는 문을 열었다.'},{eventId:'inspect',text:'지우는 내부를 살폈다.'}];
const oo=realizeObservations(oi,oe,os,{observations:[{eventId:'open',actor:'지우',place:'창고',fact:'doorClosed',object:'문',property:'닫혀 있었다'},{eventId:'inspect',actor:'지우',place:'창고',fact:'lampOff',object:'조명',property:'꺼져 있었다'},{eventId:'inspect',actor:'지우',place:'창고',fact:'doorClosed',object:'문',property:'닫혀 있었다'},{eventId:'inspect',actor:'지우',place:'사무실',fact:'lampOff',object:'컴퓨터',property:'꺼져 있었다'},{eventId:'inspect',actor:'지우',place:'창고',fact:'missing',object:'창문',property:'열려 있었다'}],results:[{eventId:'open',fact:'doorOpen',object:'출입문',property:'열렸다'},{eventId:'inspect',fact:'missing',object:'전산망',property:'복구되었다'}]});
const oc={observation:oo.text.includes('문이 닫혀 있었다.')&&oo.text.includes('조명이 꺼져 있었다.'),result:oo.text.includes('출입문이 열렸다.'),removedBlocked:oo.text.split('문이 닫혀 있었다.').length===2,remoteBlocked:!oo.text.includes('컴퓨터'),unknownBlocked:!oo.text.includes('창문')&&!oo.text.includes('전산망'),trace:oo.segments.every((s,i)=>s.eventId===oe[i].id&&s.expansions.every(a=>a.eventId===s.eventId)),state:oo.state.facts.includes('doorOpen')&&!oo.state.facts.includes('doorClosed'),order:oo.text.indexOf('문이 닫혀 있었다.')<oo.text.indexOf('지우는 문을 열었다.')&&oo.text.indexOf('출입문이 열렸다.')>oo.text.indexOf('지우는 문을 열었다.')};
console.log('OBSERVATION_REPORT '+JSON.stringify({checks:oc,text:oo.text,semantic:'UNVERIFIED',fixture:'explicit fact-to-description mappings; no inferred observation'}));

 // Preserve the original event history; add explicit environmental fixture facts only.
const fixtureObservations=[
 [0,'자료실','출입문','닫혀 있었다'],[2,'자료실','보조 출입문','닫혀 있었다'],[10,'자료실','안내 데스크 조명','켜져 있었다'],[12,'자료실','서고 창문','닫혀 있었다'],[19,'자료실','보관 상자','비어 있었다'],[24,'자료실','비상구','닫혀 있었다'],[27,'자료실','보조 조명','꺼져 있었다'],[36,'복도','회의실 문','열려 있었다'],[40,'복도','회의실 조명','켜져 있었다'],[48,'복도','창고 문','닫혀 있었다'],[55,'복도','창고 바닥','젖어 있었다'],[60,'복도','강의실 문','열려 있었다'],[66,'복도','교육실 조명','꺼져 있었다'],[72,'현관','상담실 문','닫혀 있었다'],[78,'현관','대기실 조명','켜져 있었다'],[84,'현관','통신실 문','열려 있었다'],[90,'현관','보조 단말기','꺼져 있었다'],[96,'현관','접수함','비어 있었다']];
const expandedInitial=structuredClone(longInitial);
const observationSpecs=fixtureObservations.map(([i,place,object,property],n)=>({eventId:'long'+i,actor:names[i%2],place,object,property,fact:'fixture-observation-'+n}));
expandedInitial.facts.push(...observationSpecs.map(o=>o.fact));
const expanded=realizeObservations(expandedInitial,longEvents,composed,{observations:observationSpecs,results:[]});
const expandedSpace=describeSpace(expandedInitial,longEvents,expanded.segments,features);
const dedup=realizeObservations(oi,oe,os,{results:[{eventId:'open',fact:'doorOpen',object:'출입문',property:'열렸다',redundantWithAction:true}]});
const expansions=expanded.segments.flatMap(s=>s.expansions);
const integratedChecks={length:[...expandedSpace.text].length>=3000,events:expanded.segments.length===112&&expanded.segments.every((s,i)=>s.eventId===longEvents[i].id),causal:expanded.segments.filter(s=>s.causalEvidence).length===105,grounding:expansions.every(a=>observationSpecs.some(o=>o.fact===a.fact&&o.eventId===a.eventId)),coverage:expansions.length===observationSpecs.length,unique:new Set(expansions.map(a=>a.fact)).size===expansions.length,duplicateSuppression:!dedup.text.includes('출입문이 열렸다.')&&dedup.state.facts.includes('doorOpen'),connectors:expanded.segments.filter(s=>s.connector).length<=25,goals:longInitial.goals.every(g=>expanded.state.facts.includes(g.fact))};
console.log('OBSERVATION_INTEGRATION_REPORT '+JSON.stringify({checks:integratedChecks,characters:[...expandedSpace.text].length,events:expanded.segments.length,observations:expansions.length,connectors:expanded.segments.filter(s=>s.connector).length,text:expandedSpace.text,semantic:'UNVERIFIED',fixture:'18 explicitly supplied environmental facts, not inferred or autonomous'}));

const pi=createStoryState({actors:[{id:'서윤',place:'현관',energy:100,emotion:'평온'}],places:['현관','복도','자료실','폐쇄실'],facts:[],goals:[{actor:'서윤',fact:'delivered'}]});
const pt=[{actor:'서윤',place:'복도',fact:'key',cost:1},{actor:'서윤',place:'자료실',fact:'record',requires:['key'],cost:1},{actor:'서윤',place:'자료실',fact:'delivered',requires:['record'],cost:1},{actor:'서윤',place:'현관',fact:'irrelevant',cost:1}];
const pl=[{from:'현관',to:'폐쇄실',requires:['permit']},{from:'현관',to:'복도'},{from:'복도',to:'자료실',requires:['key']}];
const pa=searchStoryArc(pi,{tasks:pt,links:pl,maxEvents:10});
const pb=searchStoryArc(pi,{tasks:pt.filter(t=>t.fact!=='key'),links:pl,maxEvents:10});
const pc={goal:pa.status==='GOALS_REACHED',prerequisites:pa.events.filter(e=>e.type==='task').map(e=>e.target).join(',')==='key,record,delivered',alternative:pa.events.filter(e=>e.type==='move').map(e=>e.target).join(',')==='복도,자료실',irrelevant:!pa.events.some(e=>e.target==='irrelevant'),blocked:pb.status==='BLOCKED_NO_PLAN'&&!pb.state.facts.includes('delivered'),causal:pa.events.filter(e=>e.requires?.length).every(e=>e.causes.length>0),originalGoals:pa.state.goals.length===1};
console.log('PREREQUISITE_PLANNING_REPORT '+JSON.stringify({checks:pc,events:pa.events,blocked:pb.status,semantic:'UNVERIFIED',fixture:'unordered supplied action library; prerequisite closure, not open-ended invention'}));

const {transition:advancePlan}=await import('./story-state.mjs');
const multi=createStoryState({actors:[{id:'서윤',place:'현관',energy:100,emotion:'평온'},{id:'지우',place:'자료실',energy:100,emotion:'평온'}],places:['현관','복도','자료실'],facts:['passage'],goals:[{actor:'서윤',fact:'delivered'},{actor:'지우',fact:'archived'}]});
const mt=[{actor:'지우',place:'자료실',fact:'record',cost:1},{actor:'서윤',place:'현관',fact:'delivered',requires:['record','verified'],cost:1},{actor:'서윤',place:'복도',fact:'verified',requires:['record'],cost:1},{actor:'지우',place:'자료실',fact:'archived',requires:['delivered'],cost:1}];
const ml=[{from:'현관',to:'복도',requires:['passage']},{from:'복도',to:'현관',requires:['passage']}];
const ma=searchStoryArc(multi,{tasks:mt,links:ml,maxEvents:15});
const first=ma.events.find(e=>e.target==='record');
const afterRecord=first?advancePlan(multi,first):multi;
const disrupted=advancePlan(afterRecord,{id:'external-closure',actor:'지우',remove:['passage'],add:['closure'],cost:0});
const alternative=[...ml,{from:'현관',to:'자료실'},{from:'자료실',to:'복도'},{from:'복도',to:'자료실'},{from:'자료실',to:'현관'}];
const replanned=searchStoryArc(disrupted,{tasks:mt,links:alternative,maxEvents:20,maxStates:10000});
const impossible=searchStoryArc(disrupted,{tasks:mt,links:ml,maxEvents:15});
const mc={multiGoals:ma.status==='GOALS_REACHED',cooperation:ma.events.some(e=>e.actor==='서윤'&&e.causes.some(id=>ma.events.some(p=>p.id===id&&p.actor==='지우'))),returnRoute:ma.events.some(e=>e.type==='move'&&e.target==='현관'),replan:replanned.status==='GOALS_REACHED',history:JSON.stringify(replanned.state.history.slice(0,disrupted.history.length))===JSON.stringify(disrupted.history),priorCause:!!first&&replanned.events.some(e=>e.causes.includes(first.id)),noRepeatedRecord:!replanned.events.some(e=>e.target==='record'),blocked:impossible.status==='BLOCKED_NO_PLAN'&&!impossible.state.facts.includes('delivered'),noClosedPassage:replanned.events.every(e=>!e.requires?.includes('passage')),originalUnchanged:multi.history.length===0&&multi.facts.includes('passage')};
console.log('MULTI_REPLAN_REPORT '+JSON.stringify({checks:mc,initialEvents:ma.events.length,replannedEvents:replanned.events.length,initialStatus:ma.status,replannedStatus:replanned.status,blocked:impossible.status,semantic:'UNVERIFIED'}));

const ri=createStoryState({actors:[{id:'서윤',place:'현관',energy:100,emotion:'평온'}],places:['현관','자료실'],goals:[{actor:'서윤',fact:'done'}]});
const rt=[{actor:'서윤',place:'현관',fact:'permit',requires:['request'],cost:1},{actor:'서윤',place:'현관',fact:'request',cost:1},{actor:'서윤',place:'자료실',fact:'done',cost:1},{actor:'서윤',place:'현관',fact:'unrelated',cost:1}];
const rl=[{from:'현관',to:'자료실',requires:['permit']}];
const ra=searchStoryArc(ri,{tasks:rt,links:rl,maxEvents:8});
const rb=searchStoryArc(ri,{tasks:rt.filter(t=>t.fact!=='request'),links:rl,maxEvents:8});
const rc={goal:ra.status==='GOALS_REACHED',routePrerequisites:ra.events.map(e=>e.target).join(',')==='request,permit,자료실,done',causal:ra.events.filter(e=>e.requires?.length).every(e=>e.causes.length>0),irrelevant:!ra.events.some(e=>e.target==='unrelated'),blocked:rb.status==='BLOCKED_NO_PLAN',originalGoals:ra.state.goals.length===1};
console.log('ROUTE_PREREQUISITE_REPORT '+JSON.stringify({checks:rc,events:ra.events,blocked:rb.status,semantic:'UNVERIFIED'}));

const shortest=searchStoryArc(disrupted,{tasks:mt,links:alternative,maxEvents:20,maxStates:10000,strategy:'shortest'});
const shortBlocked=searchStoryArc(disrupted,{tasks:mt,links:ml,maxEvents:15,strategy:'shortest'});
const shortLimit=searchStoryArc(disrupted,{tasks:mt,links:alternative,maxEvents:20,maxStates:1,strategy:'shortest'});
const shortChecks={goals:shortest.status==='GOALS_REACHED',reduction:shortest.events.length<14,minimum:shortest.events.length===7,history:JSON.stringify(shortest.state.history.slice(0,disrupted.history.length))===JSON.stringify(disrupted.history),causal:shortest.events.every(e=>(e.requires??[]).every(f=>disrupted.facts.includes(f)||shortest.events.slice(0,shortest.events.indexOf(e)).some(p=>p.add?.includes(f)))),blocked:shortBlocked.status==='BLOCKED_NO_PLAN',bounded:shortLimit.status==='LIMIT_REACHED'&&shortLimit.explored===1,priorCause:shortest.events.some(e=>e.causes.includes(first.id))};
console.log('SHORTEST_PLAN_REPORT '+JSON.stringify({checks:shortChecks,events:shortest.events.length,explored:shortest.explored,rankedEvents:replanned.events.length,plan:shortest.events.map(e=>({actor:e.actor,type:e.type,target:e.target})),semantic:'UNVERIFIED'}));

const {generateIntegratedDraft}=await import('./story-integrated-draft.mjs');
const {createHash:hashIntegration}=await import('node:crypto');
const sourceIntegration='서윤은 현관에 있었다. 복도와 자료실이 있었다. 현관 출입문은 닫혀 있었다. 복도 조명은 켜져 있었다.';
const canonIntegration={source:sourceIntegration,expectedSha256:hashIntegration('sha256').update(sourceIntegration).digest('hex'),actors:[{id:'서윤',place:'현관',energy:100,emotion:'평온',quote:'서윤은 현관에 있었다.'}],places:['현관','복도','자료실'].map(id=>({id,quote:sourceIntegration})),facts:[{fact:'현관 출입문은 닫혀 있었다',quote:sourceIntegration},{fact:'복도 조명은 켜져 있었다',quote:sourceIntegration}],goals:[{actor:'서윤',fact:'delivered'}]};
const production=generateIntegratedDraft({canon:canonIntegration,planning:{tasks:pt.filter(t=>t.fact!=='irrelevant'),links:pl.filter(l=>l.to!=='폐쇄실'),strategy:'shortest'},taskLabels:{key:'열쇠',record:'자료 기록',delivered:'자료 전달'},taskActions:{key:'확인',record:'확인',delivered:'완료'},observationCatalog:[{place:'현관',fact:'현관 출입문은 닫혀 있었다',object:'현관 출입문',property:'닫혀 있었다'},{place:'복도',fact:'복도 조명은 켜져 있었다',object:'복도 조명',property:'켜져 있었다'},{place:'자료실',fact:'missing',object:'창문',property:'열려 있었다'}]});
const prodChecks={goal:production.report.arcStatus==='GOALS_REACHED',events:production.report.events===5&&production.trace.length===5,paragraphs:production.report.paragraphs===5,observations:production.report.observations===2&&production.text.includes('현관 출입문은 닫혀 있었다'.replace('문은','문이'))&&production.text.includes('복도 조명이 켜져 있었다'),unknownBlocked:!production.text.includes('창문'),trace:production.trace.flatMap(t=>t.observations).every(o=>production.trace.some(t=>t.eventId===o.eventId)),causal:production.trace.filter(t=>t.causes.length).length===3,notAdmitted:production.report.officialAdmission===false};
console.log('PRODUCTION_OBSERVATION_REPORT '+JSON.stringify({checks:prodChecks,report:production.report,text:production.text,semantic:'UNVERIFIED',fixture:'synthetic source and catalog, automatic event assignment'}));

const scaleSource='민서와 준호는 자료실에 있었다. '+Array.from({length:18},(_,i)=>'자료실 보관함 '+(i+1)+'은 비어 있었다.').join(' ');
const scaleFacts=Array.from({length:18},(_,i)=>'자료실 보관함 '+(i+1)+'은 비어 있었다');
const scaleCanon={source:scaleSource,expectedSha256:hashIntegration('sha256').update(scaleSource).digest('hex'),actors:['민서','준호'].map(id=>({id,place:'자료실',energy:100,emotion:'평온',quote:scaleSource})),places:[{id:'자료실',quote:scaleSource}],facts:scaleFacts.map(fact=>({fact,quote:scaleSource})),goals:[{actor:'준호',fact:'scale107'}]};
const scaleTasks=Array.from({length:108},(_,i)=>({actor:['민서','준호'][i%2],place:'자료실',fact:'scale'+i,requires:i?['scale'+(i-1)]:[],cost:1})).reverse();
const scaleLabels=Object.fromEntries(distinct.map((v,i)=>['scale'+i,v]));
const scaleActions=Object.fromEntries(distinct.map((v,i)=>['scale'+i,['확인','정리','점검','완료'][i%4]]));
const scaleCatalog=scaleFacts.map((fact,i)=>({fact,place:'자료실',object:'자료실 보관함 '+(i+1),property:'비어 있었다'}));
const scaleDraft=generateIntegratedDraft({canon:scaleCanon,planning:{tasks:scaleTasks,maxEvents:120,maxStates:2000},taskLabels:scaleLabels,taskActions:scaleActions,observationCatalog:scaleCatalog,causalComposition:true});
const scaleChecks={goal:scaleDraft.report.arcStatus==='GOALS_REACHED',events:scaleDraft.report.events===108,coverage:scaleDraft.report.paragraphs===108&&scaleDraft.trace.every(t=>t.sentences.length>0),length:scaleDraft.report.cp>=3000,parts:scaleDraft.parts.length===11,observations:scaleDraft.report.observations===18,grounded:scaleDraft.trace.flatMap(t=>t.observations).every(o=>scaleFacts.includes(o.fact)),causal:scaleDraft.trace.slice(1).every(t=>t.causes.length>0),unique:scaleDraft.report.uniqueSentences===scaleDraft.report.sentences,closure:scaleDraft.report.closure.status==='LINKED_CANDIDATE',notAdmitted:!scaleDraft.report.officialAdmission};
console.log('PRODUCTION_SCALE_REPORT '+JSON.stringify({checks:scaleChecks,report:scaleDraft.report,partLengths:scaleDraft.parts.map(p=>[...p].length),semantic:'UNVERIFIED',fixture:'108 supplied dependency-linked tasks in reverse order; no free invention'}));

const richer=generateIntegratedDraft({canon:scaleCanon,planning:{tasks:scaleTasks,maxEvents:120,maxStates:2000},taskLabels:scaleLabels,taskActions:scaleActions,observationCatalog:scaleCatalog,causalComposition:true,observationSpacing:5,reportPolicy:true,profiles:['민서','준호'].map((actor,i)=>({actor,register:'formal',temperament:'reserved',relationships:[{actor:['준호','민서'][i],kind:'peer'}]}))});
const richReports=richer.trace.flatMap(t=>t.interactions??[]).filter(a=>a.kind==='report');
const richChecks={length:richer.report.cp>=3000,events:richer.report.events===108&&richer.report.paragraphs===108,goals:richer.report.arcStatus==='GOALS_REACHED',reports:richReports.length===36,groundedReports:richReports.every(r=>scaleTasks.some(t=>t.fact===r.fact&&t.actor===r.actor)&&scaleTasks.some(t=>t.actor===r.listener&&t.requires.includes(r.fact))),observations:richer.report.observations===18,spread:richer.trace.slice(0,10).flatMap(t=>t.observations).length<=2,causal:richer.trace.slice(1).every(t=>t.causes.length>0),parts:richer.parts.length===11,notAdmitted:!richer.report.officialAdmission};
console.log('PRODUCTION_RICH_REPORT '+JSON.stringify({checks:richChecks,characters:richer.report.cp,reports:richReports.length,observations:richer.report.observations,partLengths:richer.parts.map(p=>[...p].length),sample:richer.text.slice(0,600),semantic:'UNVERIFIED'}));

const cleaner=generateIntegratedDraft({canon:scaleCanon,planning:{tasks:scaleTasks,maxEvents:120,maxStates:2000},taskLabels:scaleLabels,taskActions:scaleActions,observationCatalog:scaleCatalog,causalComposition:true,observationSpacing:5,reportPolicy:true,replaceReportedAction:true,strictTaskLexicon:true,profiles:['민서','준호'].map((actor,i)=>({actor,register:'formal',temperament:'reserved',relationships:[{actor:['준호','민서'][i],kind:'peer'}]}))});
const cleanReports=cleaner.trace.flatMap(t=>t.interactions??[]).filter(a=>a.kind==='report');
const cleanChecks={length:cleaner.report.cp>=3000,events:cleaner.report.events===108&&cleaner.report.paragraphs===108,goal:cleaner.report.arcStatus==='GOALS_REACHED',reports:cleanReports.length===36,dedup:cleaner.trace.filter(t=>t.interactions?.some(a=>a.kind==='report')).every(t=>t.replacedBeatIds.length===1&&t.sentences.length===0),provenance:cleanReports.every(a=>a.sourceBeatIds.length===1&&cleaner.trace.some(t=>t.eventId===a.eventId&&t.replacedBeatIds.includes(a.sourceBeatIds[0]))),lexicon:!/(비상 연락망|외부 차량 등록증|출입 통제 단말기)[을를] 마쳤/.test(cleaner.text),observations:cleaner.report.observations===18,causal:cleaner.trace.slice(1).every(t=>t.causes.length>0),parts:cleaner.parts.length===11,notAdmitted:!cleaner.report.officialAdmission};
console.log('PRODUCTION_CLEAN_REPORT '+JSON.stringify({checks:cleanChecks,characters:cleaner.report.cp,reports:cleanReports.length,removed:cleaner.trace.flatMap(t=>t.replacedBeatIds??[]).length,sample:cleaner.text.slice(0,600),semantic:'UNVERIFIED'}));

const groupedDraft=generateIntegratedDraft({canon:scaleCanon,planning:{tasks:scaleTasks,maxEvents:120,maxStates:2000},taskLabels:scaleLabels,taskActions:scaleActions,observationCatalog:scaleCatalog,causalComposition:true,observationSpacing:5,reportPolicy:true,replaceReportedAction:true,strictTaskLexicon:true,sceneComposition:true,profiles:['민서','준호'].map((actor,i)=>({actor,register:'formal',temperament:'reserved',relationships:[{actor:['준호','민서'][i],kind:'peer'}]}))});
const groupIds=groupedDraft.sceneTrace.flatMap(g=>g.eventIds);
const groupChecks={length:groupedDraft.report.cp>=3000,reduction:groupedDraft.report.paragraphs<108,coverage:JSON.stringify(groupIds)===JSON.stringify(cleaner.trace.map(t=>t.eventId)),content:groupedDraft.text.replace(/\s+/g,' ')===cleaner.text.replace(/\s+/g,' '),reports:groupedDraft.report.reports===36,observations:groupedDraft.report.observations===18,parts:groupedDraft.parts.length===11,bounded:groupedDraft.sceneTrace.every(g=>g.eventIds.length<=3),closure:groupedDraft.report.closure.status==='LINKED_CANDIDATE',notAdmitted:!groupedDraft.report.officialAdmission};
console.log('PRODUCTION_GROUP_REPORT '+JSON.stringify({checks:groupChecks,characters:groupedDraft.report.cp,paragraphs:groupedDraft.report.paragraphs,events:groupIds.length,sample:groupedDraft.text.slice(0,600),semantic:'UNVERIFIED'}));

const affectSource='서윤은 자료실에 있었다. 귀환 일정이 변경되었다.';
const affectCanon={source:affectSource,expectedSha256:hashIntegration('sha256').update(affectSource).digest('hex'),actors:[{id:'서윤',place:'자료실',energy:100,emotion:'평온',quote:affectSource}],places:[{id:'자료실',quote:affectSource}],facts:[{fact:'귀환 일정이 변경되었다',quote:affectSource}],goals:[{actor:'서윤',fact:'ready'}]};
const affectTasks=[{actor:'서윤',place:'자료실',fact:'ready',requires:['checked'],emotion:'안도',emotionRequires:['checked'],cost:1},{actor:'서윤',place:'자료실',fact:'checked',requires:['귀환 일정이 변경되었다'],emotion:'긴장',emotionRequires:['귀환 일정이 변경되었다'],cost:1}];
const affectOpts={canon:affectCanon,planning:{tasks:affectTasks},taskLabels:{checked:'귀환 일정',ready:'귀환 준비'},taskActions:{checked:'확인',ready:'완료'},groundedMotivation:true,reportPolicy:true};
const affectDraft=generateIntegratedDraft(affectOpts);
const affectBlocked=generateIntegratedDraft({...affectOpts,planning:{tasks:affectTasks.map(t=>({...t,emotionRequires:['missing']}))}});
const affectChecks={goal:affectDraft.report.arcStatus==='GOALS_REACHED',events:affectDraft.report.events===2,emotion:affectDraft.text.includes('긴장했다.')&&affectDraft.text.includes('안도했다.'),evidence:affectDraft.trace.every(t=>t.emotionEvidence.length===1),motivation:affectDraft.trace[0].motivation?.requiredFact==='checked',blocked:!affectBlocked.text.includes('긴장했다.')&&!affectBlocked.text.includes('안도했다.'),noEvidence:affectBlocked.trace.every(t=>t.emotionEvidence.length===0),notAdmitted:!affectDraft.report.officialAdmission};
console.log('PRODUCTION_AFFECT_REPORT '+JSON.stringify({checks:affectChecks,text:affectDraft.text,blockedText:affectBlocked.text,semantic:'UNVERIFIED',fixture:'explicit emotional consequence annotations, not inferred psychology'}));

const expressiveDraft=generateIntegratedDraft({...affectOpts,characterResponse:true,profiles:[{actor:'서윤',register:'casual',temperament:'expressive'}]});
const reservedDraft=generateIntegratedDraft({...affectOpts,characterResponse:true,profiles:[{actor:'서윤',register:'casual',temperament:'reserved'}]});
const unsupportedDraft=generateIntegratedDraft({...affectOpts,characterResponse:true,profiles:[{actor:'서윤',register:'casual',temperament:'expressive'}],planning:{tasks:affectTasks.map(t=>({...t,emotionRequires:['missing']}))}});
const characterDraft=generateIntegratedDraft({canon:scaleCanon,planning:{tasks:scaleTasks,maxEvents:120,maxStates:2000},taskLabels:scaleLabels,taskActions:scaleActions,reportPolicy:true,replaceReportedAction:true,characterResponse:true,profiles:[{actor:'민서',register:'casual',temperament:'expressive',relationships:[{actor:'준호',kind:'superior'}]},{actor:'준호',register:'casual',temperament:'reserved',relationships:[{actor:'민서',kind:'peer'}]}]});
const characterReports=characterDraft.trace.flatMap(t=>t.interactions??[]).filter(a=>a.kind==='report');
const characterChecks={emotionDifference:expressiveDraft.text!==reservedDraft.text,expressive:expressiveDraft.text.includes('긴장감이 밀려왔다.')&&expressiveDraft.text.includes('마음이 한결 놓였다.'),reserved:reservedDraft.text.includes('긴장했다.')&&reservedDraft.text.includes('안도했다.'),sameEvents:JSON.stringify(expressiveDraft.trace.map(t=>t.eventId))===JSON.stringify(reservedDraft.trace.map(t=>t.eventId)),blocked:!unsupportedDraft.text.includes('긴장감이')&&!unsupportedDraft.text.includes('마음이 한결'),reports:characterReports.length===36,superior:characterReports.some(r=>r.actor==='민서')&&characterReports.filter(r=>r.actor==='민서').every(r=>r.register==='formal'&&r.style==='quote-first'),peer:characterReports.some(r=>r.actor==='준호')&&characterReports.filter(r=>r.actor==='준호').every(r=>r.register==='casual'&&r.style==='speaker-first'),notAdmitted:!characterDraft.report.officialAdmission};
console.log('PRODUCTION_CHARACTER_REPORT '+JSON.stringify({checks:characterChecks,expressive:expressiveDraft.text,reserved:reservedDraft.text,reports:characterReports.slice(0,2),semantic:'UNVERIFIED'}));

const choiceTasks=[{actor:'서윤',place:'자료실',fact:'alpha',cost:1},{actor:'서윤',place:'자료실',fact:'beta',cost:1},{actor:'서윤',place:'자료실',fact:'ready',requires:['alpha','beta'],cost:1}];
const choiceOpts={canon:affectCanon,planning:{tasks:choiceTasks},taskLabels:{alpha:'귀환 일정',beta:'개인 소지품',ready:'귀환 준비'},taskActions:{alpha:'확인',beta:'정리',ready:'완료'},characterPlanning:true};
const chooseProfile=target=>[{actor:'서윤',register:'casual',temperament:'reserved',taskPreferences:[{target,weight:6}]}];
const alphaDraft=generateIntegratedDraft({...choiceOpts,profiles:chooseProfile('alpha')});
const betaDraft=generateIntegratedDraft({...choiceOpts,profiles:chooseProfile('beta')});
const invalidChoice=generateIntegratedDraft({...choiceOpts,profiles:chooseProfile('ready'),planning:{tasks:choiceTasks.filter(t=>t.fact!=='beta')}});
const unifiedDraft=generateIntegratedDraft({canon:scaleCanon,planning:{tasks:scaleTasks,maxEvents:120,maxStates:2000},taskLabels:scaleLabels,taskActions:scaleActions,observationCatalog:scaleCatalog,causalComposition:true,observationSpacing:5,reportPolicy:true,replaceReportedAction:true,strictTaskLexicon:true,sceneComposition:true,characterResponse:true,characterPlanning:true,profiles:[{actor:'민서',register:'casual',temperament:'expressive',relationships:[{actor:'준호',kind:'superior'}]},{actor:'준호',register:'casual',temperament:'reserved',relationships:[{actor:'민서',kind:'peer'}]}]});
const unifiedChecks={choice:alphaDraft.trace[0].eventId.includes('alpha')&&betaDraft.trace[0].eventId.includes('beta'),goal:[alphaDraft,betaDraft].every(d=>d.report.arcStatus==='GOALS_REACHED'&&d.report.events===3),dependency:[alphaDraft,betaDraft].every(d=>d.trace[2].causes.length===2),bias:[alphaDraft,betaDraft].every(d=>d.trace[0].characterBias===6),blocked:invalidChoice.report.arcStatus!=='GOALS_REACHED',grammar:expressiveDraft.text.includes('서윤에게 긴장감이 밀려왔다.'),lexicon:!/(비상 연락망|외부 차량 등록증|출입 통제 단말기)[을를] 마쳤/.test(unifiedDraft.text),coverage:unifiedDraft.sceneTrace.flatMap(g=>g.eventIds).length===108,observations:unifiedDraft.report.observations===18,reports:unifiedDraft.report.reports===36,parts:unifiedDraft.parts.length===11,length:unifiedDraft.report.cp>=3000,notAdmitted:!unifiedDraft.report.officialAdmission};
console.log('PRODUCTION_UNIFIED_REPORT '+JSON.stringify({checks:unifiedChecks,alpha:alphaDraft.text,beta:betaDraft.text,characters:unifiedDraft.report.cp,paragraphs:unifiedDraft.report.paragraphs,sample:unifiedDraft.text.slice(0,400),semantic:'UNVERIFIED'}));

const domainGoals=[{actor:'민서',fact:'귀환 준비'},{actor:'준호',fact:'복귀 준비'},{actor:'민서',fact:'기록 인수인계 준비'},{actor:'준호',fact:'당직 회의 준비'},{actor:'민서',fact:'장비 점검 준비'},{actor:'준호',fact:'업무 보고 준비'}];
const domainCanon={...scaleCanon,goals:domainGoals};
const domainDraft=generateIntegratedDraft({canon:domainCanon,planning:{maxEvents:60,maxStates:2000},groundedMotivation:true,sceneComposition:true});
const domainUnknown=generateIntegratedDraft({canon:{...domainCanon,goals:[...domainGoals,{actor:'민서',fact:'미지의 목표'}]},planning:{maxEvents:60,maxStates:2000}});
const domainPlan=domainDraft.report.goalDecomposition;
const domainChecks={goal:domainDraft.report.arcStatus==='GOALS_REACHED',plans:domainPlan.plans.length===6,tasks:domainPlan.tasks.length===24,events:domainDraft.report.events===24,dependencies:domainPlan.plans.every(p=>p.steps.length===3&&domainPlan.tasks.find(t=>t.fact===p.goal).requires.includes(p.steps[2])),labels:domainDraft.text.includes('복귀 일정')&&domainDraft.text.includes('장비 점검 범위')&&domainDraft.text.includes('당직 회의 자료'),unknown:domainUnknown.report.goalDecomposition.unsupported.some(g=>g.fact==='미지의 목표')&&domainUnknown.report.arcStatus!=='GOALS_REACHED',parts:domainDraft.parts.length===11,notAdmitted:!domainDraft.report.officialAdmission};
console.log('PRODUCTION_DOMAIN_REPORT '+JSON.stringify({checks:domainChecks,characters:domainDraft.report.cp,events:domainDraft.report.events,plans:domainPlan.plans.length,sample:domainDraft.text.slice(0,500),semantic:'UNVERIFIED',method:'bounded recipes, no autonomous invention'}));

const contextualGoal=generateIntegratedDraft({canon:{...affectCanon,goals:[{actor:'서윤',fact:'실습 종료 후 귀환 준비'}]}});
const contextualChecks={goal:contextualGoal.report.arcStatus==='GOALS_REACHED',events:contextualGoal.report.events===4,output:contextualGoal.text.includes('실습 종료 후 귀환 준비를 마쳤다.'),supported:contextualGoal.report.goalDecomposition.unsupported.length===0};
console.log('PRODUCTION_CONTEXTUAL_GOAL_REPORT '+JSON.stringify({checks:contextualChecks,characters:contextualGoal.report.cp,events:contextualGoal.report.events}));

const linkedGoals=[{actor:'민서',fact:'기록 인수인계 준비'},{actor:'준호',fact:'당직 회의 준비'},{actor:'민서',fact:'업무 보고 준비'}];
const linkedDependencies=[{goal:'당직 회의 준비',requires:['기록 인수인계 준비']},{goal:'업무 보고 준비',requires:['당직 회의 준비']}];
const linkedOpts={canon:{...scaleCanon,goals:linkedGoals},planning:{goalDependencies:linkedDependencies,maxEvents:30,maxStates:2000},sceneComposition:true};
const linkedDraft=generateIntegratedDraft(linkedOpts);
const linkedPlans=linkedDraft.report.goalDecomposition.plans;
const linkedTrace=linkedDraft.trace;
const findTarget=f=>linkedTrace.findIndex(t=>JSON.parse(t.eventId)[3]===f);
let cycleBlocked=false,unknownBlocked=false;
try{generateIntegratedDraft({...linkedOpts,planning:{goalDependencies:[...linkedDependencies,{goal:'기록 인수인계 준비',requires:['업무 보고 준비']}]}});}catch(e){cycleBlocked=e.message==='CYCLIC_GOAL_DEPENDENCY';}
try{generateIntegratedDraft({...linkedOpts,planning:{goalDependencies:[{goal:'당직 회의 준비',requires:['missing']}]}});}catch(e){unknownBlocked=e.message==='INVALID_GOAL_DEPENDENCY';}
const linkedChecks={goal:linkedDraft.report.arcStatus==='GOALS_REACHED',events:linkedDraft.report.events===12,order:linkedDependencies.every(d=>findTarget(d.requires[0])>=0&&findTarget(d.requires[0])<findTarget(linkedPlans.find(p=>p.goal===d.goal).steps[0])),causes:linkedDependencies.every(d=>linkedTrace[findTarget(linkedPlans.find(p=>p.goal===d.goal).steps[0])]?.causes.includes(linkedTrace[findTarget(d.requires[0])]?.eventId)),cycleBlocked,unknownBlocked,contextual:contextualGoal.report.events===4,domain:domainDraft.report.events===24,notAdmitted:!linkedDraft.report.officialAdmission};
console.log('PRODUCTION_LINKED_GOAL_REPORT '+JSON.stringify({checks:linkedChecks,events:linkedDraft.report.events,characters:linkedDraft.report.cp,plans:linkedPlans,text:linkedDraft.text,semantic:'UNVERIFIED'}));

const handoffOpts={...linkedOpts,planning:{...linkedOpts.planning,requireHandoffs:true}};
const handoffDraft=generateIntegratedDraft(handoffOpts);
const handoffPlan=handoffDraft.report.goalDecomposition;
const handoffTrace=handoffDraft.trace.filter(t=>t.handoff);
const handoffChecks={goal:handoffDraft.report.arcStatus==='GOALS_REACHED',events:handoffDraft.report.events===14,handoffs:handoffTrace.length===2,source:handoffTrace.every(t=>t.causes.some(id=>JSON.parse(id)[3]===t.handoff.sourceFact)),recipient:handoffTrace.every(t=>t.text===undefined&&t.sentences.some(s=>s.text.includes(t.handoff.listener+'에게'))),followup:handoffTrace.every(t=>handoffDraft.trace.some(n=>n.causes.includes(t.eventId)&&JSON.parse(n.eventId)[1]===t.handoff.listener)),distinct:handoffPlan.handoffs.length===2,legacy:linkedDraft.report.events===12,notAdmitted:!handoffDraft.report.officialAdmission};
console.log('PRODUCTION_HANDOFF_REPORT '+JSON.stringify({checks:handoffChecks,events:handoffDraft.report.events,characters:handoffDraft.report.cp,text:handoffDraft.text,semantic:'UNVERIFIED'}));

const recoveryTasks=[{actor:'서윤',place:'자료실',fact:'checked',cost:1,forbids:['fault']},{actor:'서윤',place:'자료실',fact:'repaired',requires:['fault'],remove:['fault'],cost:1},{actor:'서윤',place:'자료실',fact:'ready',requires:['checked'],forbids:['fault'],cost:1}];
const recoveryOpts={canon:affectCanon,planning:{tasks:recoveryTasks,maxEvents:15,disruptions:[{actor:'서윤',afterFact:'checked',fact:'fault',remove:['checked'],label:'확인했던 일정에 오류가 발견되었다.'}]},taskLabels:{checked:'귀환 일정',repaired:'일정 오류',ready:'귀환 준비'},taskActions:{checked:'확인',repaired:'정리',ready:'완료'}};
const recoveryDraft=generateIntegratedDraft(recoveryOpts);
const noRecovery=generateIntegratedDraft({...recoveryOpts,planning:{...recoveryOpts.planning,tasks:recoveryTasks.filter(t=>t.fact!=='repaired')}});
const recoveryTargets=recoveryDraft.trace.map(t=>JSON.parse(t.eventId)[3]);
const recoveryChecks={goal:recoveryDraft.report.arcStatus==='GOALS_REACHED',order:JSON.stringify(recoveryTargets)===JSON.stringify(['checked','fault','repaired','checked','ready']),once:recoveryDraft.trace.filter(t=>t.disruption).length===1,render:recoveryDraft.text.includes('확인했던 일정에 오류가 발견되었다.'),blocked:noRecovery.report.arcStatus!=='GOALS_REACHED',legacy:handoffDraft.report.events===14,notAdmitted:!recoveryDraft.report.officialAdmission};
console.log('PRODUCTION_RECOVERY_REPORT '+JSON.stringify({checks:recoveryChecks,events:recoveryDraft.report.events,targets:recoveryTargets,text:recoveryDraft.text,semantic:'UNVERIFIED'}));
