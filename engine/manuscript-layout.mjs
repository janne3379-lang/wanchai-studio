import {inspectStructure} from './structure.mjs';
export function layoutManuscript({identity,title,episodeTitle,parts,intro,chapterTitles,epilogueTitle,closing}){
 const plain=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&!/[\r\n*]/.test(s);
 if(!plain(title)||!plain(episodeTitle)||!plain(epilogueTitle)||!Array.isArray(chapterTitles)||chapterTitles.length!==10||!chapterTitles.every(plain)||!Array.isArray(intro)||intro.length!==3||!intro.every(plain)||!/^\d{4}년 \d{1,2}월 \d{1,2}일/.test(intro[0])||!Array.isArray(closing)||closing.length!==7||!closing.every(plain)||!Array.isArray(parts)||parts.length!==11||!parts.every(s=>typeof s==='string'&&s.trim()&&!/^### |^---$/m.test(s)))throw Error('INVALID_LAYOUT');
 const {episode,revision,ks}=identity;
 const text=[`# ${title}\n## 제${episode}화 R${revision}. ${episodeTitle}\n### ${ks}`,...intro.map(s=>'*'+s+'*'),'---',...chapterTitles.map((s,i)=>`### ${i+1}장. ${s}\n\n${parts[i]}`),'---',`### 에필로그. ${epilogueTitle}\n\n${parts[10]}`,...closing.map(s=>'*'+s+'*'),`**— 제${episode}화 R${revision} 끝.**`].join('\n\n');
 // Header must occupy the first three consecutive lines.
 const result=inspectStructure(text,identity);
 return {text,result,officialAdmission:false};
}
