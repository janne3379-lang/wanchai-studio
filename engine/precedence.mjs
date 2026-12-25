export function resolveRules(rules,{episode,head}){
 if(!Array.isArray(rules)||!Number.isInteger(episode)||! /^[a-f0-9]{40}$/i.test(head))throw Error('INVALID_CONTEXT');
 const ids=new Set();
 for(const r of rules){
  if(!r.id||ids.has(r.id)||!r.key||!r.source||r.head!==head||!['inherited','H','user'].includes(r.origin)||!Number.isInteger(r.from)||!Number.isInteger(r.to)||r.from>r.to||typeof r.value!=='string')throw Error('INVALID_RULE');
  ids.add(r.id);
 }
 const active=rules.filter(r=>r.from<=episode&&episode<=r.to),groups=new Map(),history=[],effective=[],conflicts=[];
 for(const r of active){if(!groups.has(r.key))groups.set(r.key,[]);groups.get(r.key).push(r);}
 for(const [key,group] of groups){
  const replaced=new Set();
  for(const r of group){
   for(const id of r.supersedes??[]){
    const old=group.find(x=>x.id===id);
    if(!old||old.id===r.id||!r.approval||!(r.origin==='user'||(r.origin==='H'&&old.origin==='inherited'))){conflicts.push({key,reason:'UNPROVEN_OVERRIDE',id:r.id});continue;}
    replaced.add(id);history.push({old:id,replacement:r.id,approval:r.approval});
   }
  }
  const remaining=group.filter(r=>!replaced.has(r.id));
  if(!remaining.length||new Set(remaining.map(r=>r.value)).size!==1){conflicts.push({key,reason:'UNRESOLVED_CONFLICT'});continue;}
  effective.push({key,value:remaining[0].value,ids:remaining.map(r=>r.id)});
 }
 return {effective,history,conflicts,status:conflicts.length?'BLOCKED_CONFLICT':'RESOLVED_EXPLICIT_ONLY',officialAdmission:false};
}
