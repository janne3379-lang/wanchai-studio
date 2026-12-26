export function inspectStoryClosure({parts,initial,final,arcStatus}){
 const goals=initial.goals??[];
 const facts=new Set(final.facts);
 const resolved=goals.filter(g=>facts.has(g.fact));
 const unresolved=goals.filter(g=>!facts.has(g.fact));
 const body=parts.slice(0,10).flat().map(s=>s.event);
 const epilogue=(parts[10]??[]).map(s=>s.event);
 const bodyIds=new Set(body.map(e=>e.id));
 const links=epilogue.flatMap(e=>(e.causes??[]).filter(id=>bodyIds.has(id)).map(id=>({from:id,to:e.id})));
 const goalEvidence=resolved.map(g=>({actor:g.actor,fact:g.fact,eventIds:final.history.filter(e=>(e.add??[]).includes(g.fact)).map(e=>e.id)}));
 const status=parts.length!==11||!epilogue.length?'BLOCKED_EPILOGUE':arcStatus!=='GOALS_REACHED'||unresolved.length?'UNRESOLVED_GOALS':links.length?'LINKED_CANDIDATE':'UNLINKED_EPILOGUE';
 return {status,resolved,unresolved,links,goalEvidence,epilogueEventIds:epilogue.map(e=>e.id),semantic:'UNVERIFIED',officialAdmission:false};
}
