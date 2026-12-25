export function buildCausality({head,memory,events,links}){
 if(!/^[a-f0-9]{40}$/i.test(head)||memory.head!==head||!Array.isArray(events)||!Array.isArray(links))throw Error('INVALID_BINDING');
 const evidence=s=>s&&typeof s.quote==='string'&&s.quote.trim()&&memory.records.some(r=>r.path===s.path&&r.line===s.line&&r.text.includes(s.quote));
 const map=new Map(),issues=[],edges=new Map(),seen=new Set();
 for(const e of events){
 if(typeof e.id!=='string'||!e.id.trim()||map.has(e.id)||!Number.isInteger(e.episode)||e.episode<1||!Number.isInteger(e.order)||e.order<0||!['CONFIRMED','HEARSAY','HYPOTHESIS','UNKNOWN'].includes(e.status))throw Error('INVALID_EVENT');
 if(!evidence(e.source))throw Error('MISSING_EVIDENCE');
 map.set(e.id,e);edges.set(e.id,[]);
 }
 for(const l of links){
 const a=map.get(l.cause),b=map.get(l.effect),key=JSON.stringify([l.cause,l.effect]);
 if(!a||!b||seen.has(key)||!['CONFIRMED','HYPOTHESIS','UNKNOWN'].includes(l.status))throw Error('INVALID_LINK');
 seen.add(key);
 if(!evidence(l.source))throw Error('MISSING_EVIDENCE');
 if(a.status!=='CONFIRMED'||b.status!=='CONFIRMED'||l.status!=='CONFIRMED'){issues.push({code:'UNVERIFIED_LINK',cause:l.cause,effect:l.effect});continue;}
 if(a.episode>b.episode||(a.episode===b.episode&&a.order>=b.order))issues.push({code:'CAUSE_NOT_BEFORE_EFFECT',cause:l.cause,effect:l.effect});
 edges.get(a.id).push(b.id);
 }
 const indegree=new Map([...map.keys()].map(k=>[k,0]));
 for(const list of edges.values())for(const k of list)indegree.set(k,indegree.get(k)+1);
 const queue=[...indegree].filter(([,n])=>n===0).map(([k])=>k);let visited=0;
 for(let i=0;i<queue.length;i++){visited++;for(const k of edges.get(queue[i])){const n=indegree.get(k)-1;indegree.set(k,n);if(n===0)queue.push(k);}}
 if(visited!==map.size)issues.push({code:'CAUSAL_CYCLE'});
 return {head,events:JSON.parse(JSON.stringify(events)),links:JSON.parse(JSON.stringify(links)),issues,scope:'DECLARED_EVENT_ORDER_AND_LINKS_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
