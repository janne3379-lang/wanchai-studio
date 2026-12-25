const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function buildChronology({head,memory,episodes}){
 if(!/^[a-f0-9]{40}$/i.test(head)||memory.head!==head||!Array.isArray(episodes))throw Error('INVALID_BINDING');
 const seen=new Set(),rows=[];
 for(const e of episodes){
  if(!Number.isInteger(e.episode)||e.episode<1||seen.has(e.episode)||!dateOK(e.start)||!dateOK(e.end)||e.start>e.end)throw Error('INVALID_EPISODE');
  seen.add(e.episode);
  if(!['CURRENT','FLASHBACK','UNKNOWN'].includes(e.mode))throw Error('INVALID_MODE');
  if(!e.source||typeof e.source.quote!=='string'||!e.source.quote.trim()||!memory.records.some(r=>r.path===e.source.path&&r.line===e.source.line&&r.text.includes(e.source.quote)))throw Error('MISSING_EVIDENCE');
  rows.push(JSON.parse(JSON.stringify(e)));
 }
 rows.sort((a,b)=>a.episode-b.episode);
 const issues=[];let previous=null;
 for(const e of rows){
  if(e.mode==='UNKNOWN'){issues.push({code:'UNKNOWN_DATE_CONTEXT',episode:e.episode});continue;}
  if(e.mode==='FLASHBACK')continue;
  if(previous&&e.start<previous.start)issues.push({code:'CURRENT_DATE_REGRESSION',episode:e.episode,previous:previous.episode});
  if(previous&&e.episode>previous.episode+1)issues.push({code:'CURRENT_SEQUENCE_GAP',episode:e.episode,previous:previous.episode});
  previous=e;
 }
 return {head,rows,issues,scope:'EXPLICIT_EPISODE_CLAIMS_ONLY',semantic:'UNVERIFIED',officialAdmission:false};
}
