import {particle} from './korean-realizer.mjs';
export function composeScene(events,segments,paragraphs){
 const out=[];
 let lastConnector=-3;
 for(const [i,e] of events.entries()){
  const s=segments[i],p=paragraphs[i];
  if(s.eventId!==e.id||p.eventId!==e.id)throw Error('EVENT_ALIGNMENT');
  let text=s.text;
  const topic=particle(e.actor,'topic')+' ';
  const mood=s.additions?.find(a=>a.kind==='emotion');
  if(mood&&text.startsWith(topic)&&!text.includes('“')){
   const ending=mood.text.slice(topic.length);
   const tail='. '+ending;
   if(text.endsWith(tail)){
    const base=text.slice(0,-tail.length);
    // Only inflect recognized completed predicates; otherwise retain separate clauses.
    const forms=[['했다','했고'],['보았다','보았고'],['두었다','두었고'],['마쳤다','마쳤고'],['끝냈다','끝냈고']];
    const form=forms.find(([a])=>base.endsWith(a));
    if(form)text=base.slice(0,-form[0].length)+form[1]+' '+ending;
   }
  }
  const prior=events[i-1];
  const causal=prior&&(e.causes??[]).includes(prior.id)&&(e.requires??[]).some(f=>prior.add?.includes(f));
  let connector='';
  if(causal&&!text.includes('“')&&text.startsWith(topic)&&i-lastConnector>=4){
   connector=prior.actor===e.actor?'이어서 ':'뒤이어 ';
   text=connector+text;lastConnector=i;
  }
  out.push({...s,text,connector,sourceEventIds:[e.id],causalEvidence:causal?prior.id:null});
 }
 return out;
}
