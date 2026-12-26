import assert from 'node:assert/strict';
import {planStoryWorld as plan} from '../engine/story-planner.mjs';
import {expandEventScene} from '../engine/event-scene.mjs';
import {realizeStoryClause} from '../engine/clause-realizer.mjs';
import {assembleDraft} from '../engine/draft-pipeline.mjs';
import {planScene} from '../engine/scene-plan.mjs';

const make=()=>({actors:[
 {id:'민수',place:'사무실',energy:10,emotion:'평온',capabilities:['move','collect','read','transfer','share']},
 {id:'지영',place:'회의실',energy:10,emotion:'평온',capabilities:[]}
],places:['사무실','복도','회의실'],items:[{id:'보고서',place:'사무실'}],
 routes:[{from:'사무실',to:'복도',cost:1},{from:'복도',to:'회의실',cost:1}],
 goals:[{type:'known',actor:'지영',item:'보고서'},{type:'holder',actor:'지영',item:'보고서'}]});
const world=make(),r=plan(world);
const type=t=>r.events.filter(e=>e.type===t);
const has=(s,...v)=>s.facts.includes(JSON.stringify(v));
const scene={place:'사무실',cast:['민수','지영'],storyWorld:world};
const tests=[
 ['goal-only event derivation',()=>{assert.equal(r.status,'PROPOSED');assert.equal(r.events.length,6);assert.ok(!('rules'in world)&&!('beats'in world));}],
 ['route traversal',()=>assert.deepEqual(type('move').map(e=>e.destination),['복도','회의실'])],
 ['exclusive possession',()=>{assert.ok(has(r.finalState,'held','지영','보고서'));assert.ok(!has(r.finalState,'held','민수','보고서'));assert.ok(!has(r.finalState,'loose','보고서','사무실'));}],
 ['knowledge propagation',()=>{assert.ok(has(r.finalState,'known','지영','보고서'));assert.ok(type('share')[0].causes.includes(type('read')[0].id));}],
 ['actual precondition provenance',()=>{const produced=new Map();const initial=new Set([JSON.stringify(['at','민수','사무실']),JSON.stringify(['at','지영','회의실']),JSON.stringify(['loose','보고서','사무실'])]);for(const e of r.events){assert.ok(e.requires.every(f=>initial.has(f)));assert.deepEqual(e.causes,[...new Set(e.requires.map(f=>produced.get(f)).filter(Boolean))]);for(const f of e.remove){initial.delete(f);produced.delete(f);}for(const f of e.add){initial.add(f);produced.set(f,e.id);}}}],
 ['energy conservation',()=>assert.equal(r.finalState.actors[0].energy,4)],
 ['changed goals change plan',()=>{const w=make();w.goals=[{type:'holder',actor:'민수',item:'보고서'}];assert.deepEqual(plan(w).events.map(e=>e.type),['collect']);}],
 ['alternate agent based on capability',()=>{const w=make();w.actors[0].capabilities=w.actors[0].capabilities.filter(c=>!['read','share'].includes(c));w.actors[1].capabilities=['read'];const p=plan(w);assert.equal(p.status,'PROPOSED');assert.equal(p.events.find(e=>e.type==='read').actor,'지영');assert.ok(!p.events.some(e=>e.type==='share'));}],
 ['missing route blocks',()=>{const w=make();w.routes.pop();assert.equal(plan(w).status,'NO_PLAN');}],
 ['insufficient energy blocks',()=>{const w=make();w.actors[0].energy=2;assert.equal(plan(w).status,'NO_PLAN');}],
 ['missing knowledge capability blocks',()=>{const w=make();w.actors[0].capabilities=w.actors[0].capabilities.filter(c=>c!=='read');assert.equal(plan(w).status,'NO_PLAN');}],
 ['invalid item ownership rejected',()=>{const w=make();w.items[0].holder='민수';assert.throws(()=>plan(w),/INVALID_ITEM_LOCATION/);}],
 ['unknown goal rejected',()=>{const w=make();w.goals[0].item='미등록';assert.throws(()=>plan(w),/INVALID_GOAL/);}],
 ['depth and state caps fail closed',()=>{for(const [opts,status] of [[{maxDepth:1},'DEPTH_LIMIT'],[{maxStates:1},'SEARCH_LIMIT']]){const p=plan(world,opts);assert.equal(p.status,status);assert.deepEqual(p.events,[]);assert.equal(p.officialAdmission,false);}}],
 ['determinism and unchanged input',()=>{assert.deepEqual(plan(world),r);assert.deepEqual(world,make());}],
 ['scene integration and cast protection',()=>{const s=expandEventScene(scene);assert.equal(s.beats.length,6);assert.ok(s.beats.every(e=>e.kind==='PROPOSED'));assert.deepEqual(s.finalStoryState,r.finalState);assert.throws(()=>expandEventScene({...scene,cast:['민수']}),/WORLD_SCENE_MISMATCH/);assert.throws(()=>expandEventScene({...scene,beats:[{}]}),/AMBIGUOUS_SCENE_INPUT/);}],
 ['natural argument frames',()=>{assert.equal(realizeStoryClause(type('transfer')[0].clause),'민수가 지영에게 보고서를 건넸다.');assert.equal(realizeStoryClause(type('share')[0].clause),'민수가 지영과 보고서에 대해 이야기했다.');assert.equal(realizeStoryClause(type('move')[0].clause),'민수가 복도로 이동했다.');}],
 ['pipeline generation without authored beats',async()=>{const head='a'.repeat(40),path='fixture.md',quote='사무실',source={path,line:1,quote},identity={episode:1,revision:1,ks:'KS-8.48'};
 const items=['서류','기록','문서','수첩','시계','보고서','사진','편지','지도','명단','장부','증명서'];
 const parts=items.map((item,index)=>({index,scene:{episode:1,date:'1987-08-31',place:quote,source,cast:['민수','지영'],storyWorld:{actors:[{id:'민수',place:quote,energy:5,emotion:'평온',capabilities:['read','transfer','share']},{id:'지영',place:quote,energy:5,emotion:'평온',capabilities:[]}],places:[quote],items:[{id:item,holder:'민수'}],routes:[],goals:[{type:'holder',actor:'지영',item},{type:'known',actor:'지영',item}]}}}));
 const result=await assembleDraft({head,branch:'test',files:[{path,text:quote}],voiceEntries:[],episodes:[{episode:1,start:'1987-08-31',end:'1987-08-31',mode:'CURRENT',source}],parts,identity});
 assert.equal(result.preflight.total,36);assert.equal(result.preflight.unique,36);assert.equal(result.repetitions.length,0);assert.ok(result.text.includes('지영에게 서류를 건넸다.'));assert.equal(result.checks.length.status,'VIOLATION');assert.equal(result.officialAdmission,false);assert.equal(result.semantic,'UNVERIFIED');console.log('R2_PIPELINE '+JSON.stringify({beats:result.preflight.total,unique:result.preflight.unique,cp:[...result.text].length,length:result.checks.length.status,officialAdmission:false}));}],
 ['already-satisfied goals do not pad narrative',()=>{const w=make();w.goals=[{type:'at',actor:'지영',place:'회의실'}];assert.deepEqual(plan(w).events,[]);assert.throws(()=>expandEventScene({...scene,storyWorld:w}),/STORY_PLAN_UNAVAILABLE/);}],
 ['unregistered clause participants blocked',()=>{const head='a'.repeat(40),source={path:'test.md',line:1,quote:'사무실'},memory={head,records:[{path:source.path,line:1,text:source.quote}]};const s={episode:1,date:'1987-08-31',place:'사무실',source,cast:['민수'],beats:[{id:'a',order:0,actor:'민수',kind:'PROPOSED',clause:{subject:'민수',object:'보고서',recipient:'지영',verb:'건네다'}}]};assert.throws(()=>planScene({head,memory,scene:s}),/UNKNOWN_CLAUSE_TARGET/);assert.throws(()=>realizeStoryClause({...s.beats[0].clause,partner:'지영'}),/AMBIGUOUS_ARGUMENT_FRAME/);}],
 ['semantic certification remains locked',()=>{assert.equal(r.semantic,'UNVERIFIED');assert.equal(r.officialAdmission,false);}]
];
let passed=0;
for(const [name,test] of tests){try{await test();passed++;console.log('PASS '+name);}catch(e){console.error('FAIL '+name,e);}}
console.log('R2_PASS '+passed+'/'+tests.length);
assert.equal(passed,tests.length);
