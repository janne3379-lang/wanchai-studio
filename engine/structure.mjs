export function inspectStructure(text,{episode,revision,ks}){
 if(typeof text!=='string'||!Number.isInteger(episode)||!Number.isInteger(revision)||typeof ks!=='string')throw Error('INVALID_INPUT');
 const lines=text.replace(/\r\n/g,'\n').split('\n'),cp=s=>[...s].length;
 const blocks=s=>s.trim().split(/\n\s*\n/).filter(Boolean);
 const italic=s=>/^\*[^*][\s\S]*[^*]\*$/.test(s)&&!s.startsWith('**')&&!s.endsWith('**');
 const headings=lines.map((s,i)=>({s,i})).filter(x=>/^### /.test(x.s));
 const chapters=headings.filter(x=>/^### \d+장\./.test(x.s));
 const ep=headings.filter(x=>/^### 에필로그\./.test(x.s));
 const sep=lines.flatMap((s,i)=>s==='---'?[i]:[]);
 const intro=blocks(lines.slice(3,sep[0]).join('\n'));
 const tail=blocks(lines.slice((ep[0]?.i??lines.length)+1).join('\n'));
 const end=tail.pop()??'';
 const closing=tail.slice(-7),lengths=closing.map(s=>cp(s.slice(1,-1)));
 const checks={
 length:cp(text)>=40000&&cp(text)<=50000,
 header:/^# .+/.test(lines[0])&&lines[1]?.startsWith('## 제'+episode+'화 R'+revision+'. ')&&lines[2]==='### '+ks,
 intro:intro.length===3&&intro.every(italic)&&/^\*\d{4}년 \d{1,2}월 \d{1,2}일/.test(intro[0]),
 chapters:chapters.length===10&&chapters.every((x,i)=>x.s.startsWith('### '+(i+1)+'장. ')),
 epilogue:ep.length===1&&headings.length===12&&ep[0].i>(chapters[9]?.i??Infinity),
 separators:sep.length===2&&sep[0]<(chapters[0]?.i??-1)&&sep[1]>(chapters[9]?.i??Infinity)&&sep[1]<(ep[0]?.i??-1),
 nonempty:chapters.length===10&&ep.length===1&&chapters.every((x,i)=>lines.slice(x.i+1,i===9?sep[1]:chapters[i+1].i).join('').trim().length>0)&&tail.length>7,
 closing:closing.length===7&&closing.every(italic)&&!italic(tail[tail.length-8]??'')&&lengths.every(n=>n>=20&&n<=100)&&lengths.reduce((a,b)=>a+b,0)>=280&&lengths.reduce((a,b)=>a+b,0)<=520,
 end:end==='**— 제'+episode+'화 R'+revision+' 끝.**'
 };
 return {checks,cp:cp(text),closingCP:lengths.reduce((a,b)=>a+b,0),status:Object.values(checks).every(Boolean)?'STRUCTURAL_PASS_ONLY':'VIOLATION',officialAdmission:false};
}
