import {particle} from './korean-realizer.mjs';
// Explicit argument frames, not free-form semantic inference.
const frames=Object.freeze({
 '살피다':['object','살폈다'],'펼치다':['object','펼쳤다'],'접다':['object','접었다'],'닫다':['object','닫았다'],'열다':['object','열었다'],'적다':['object','적었다'],'챙기다':['object','챙겼다'],'내려놓다':['object','내려놓았다'],'들다':['object','들었다'],'받다':['object','받았다'],'꺼내다':['object','꺼냈다'],'넣다':['object','넣었다'],
 '향하다':['direction','향했다'],'돌아가다':['direction','돌아갔다'],'다가가다':['direction','다가갔다'],'이동하다':['direction','이동했다'],
 '앉다':['none','앉았다'],'일어서다':['none','일어섰다'],'멈추다':['none','멈췄다'],'웃다':['none','웃었다'],'고개를 끄덕이다':['none','고개를 끄덕였다'],'한숨을 쉬다':['none','한숨을 쉬었다'],
 '인사하다':['with','인사했다'],'이야기하다':['with','이야기했다']
});
export function realizeExtended({subject,verb,object,topic=false}){
 if(!Object.hasOwn(frames,verb)||typeof topic!=='boolean')throw Error('UNSUPPORTED_FRAME');
 const [kind,past]=frames[verb];
 if(kind==='none'&&object!==undefined)throw Error('UNEXPECTED_ARGUMENT');
 if(kind!=='none'&&(typeof object!=='string'||!object.trim()))throw Error('MISSING_ARGUMENT');
 return particle(subject,topic?'topic':'subject')+' '+(kind==='none'?'':particle(object,kind)+' ')+past+'.';
}
export const supportedFrames=Object.freeze(Object.keys(frames));
