export function deriveReactions(beats,profiles,{history=[]}={}){
 const used=new Set(history.map(r=>JSON.stringify([r.actor,r.dialogue])));
 const out=[];
 for(const b of beats){
  if(!['reaction_opportunity','emotion','action'].includes(b.kind))continue;
  const p=profiles.find(p=>p.actor===b.actor);
  if(!p)continue;
  if(!['formal','casual'].includes(p.register)||!['reserved','expressive'].includes(p.temperament))throw Error('INVALID_PROFILE');
  const relation=p.relationships?.find(r=>r.actor===b.toward)?.kind??'unknown';
  const intent=b.kind==='reaction_opportunity'?'greet':b.kind==='emotion'?'reflect':b.action==='task'?'acknowledge':null;
  if(!intent)continue;
  const formal=p.register==='formal'||relation==='superior'||relation==='unknown';
  const lines=intent==='greet'?(formal?['안녕하세요.','오셨습니까?']:['안녕.','왔어?']):intent==='acknowledge'?(formal?['확인하겠습니다.','알겠습니다.']:['확인할게.','알겠어.']):[];
  const preferred=p.temperament==='expressive'?[...lines].reverse():lines;
  const dialogue=preferred.find(line=>!used.has(JSON.stringify([b.actor,line])))??null;
  if(dialogue)used.add(JSON.stringify([b.actor,dialogue]));
  out.push({actor:b.actor,beatId:b.id,intent,relation,register:formal?'formal':'casual',emotion:b.to??b.observedEmotion??null,dialogue,dialogueStatus:dialogue?'REALIZED':lines.length?'EXHAUSTED':'NOT_REQUIRED',status:'PROPOSED',semantic:'UNVERIFIED'});
 }
 return out;
}
