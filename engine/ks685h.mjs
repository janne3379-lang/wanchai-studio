import {compileContract} from './contract.mjs';
export const HEAD='b4804f4a976dc1fb2c7da3eb79df931985de44ba';
export const PATH='protocol/KS-6.85H_CONSOLIDATED_ACTIVE.md';
export const BLOB='d175df5243580f8c9a4904d0fcd249117843b848';
export async function registerH({head,path,blob,text}){
 if(head!==HEAD||path!==PATH||blob!==BLOB)throw Error('SOURCE_BINDING_MISMATCH');
 const bytes=new TextEncoder().encode(text),prefix=new TextEncoder().encode('blob '+bytes.length+'\0'),all=new Uint8Array(prefix.length+bytes.length);all.set(prefix);all.set(bytes,prefix.length);
 const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',all)),b=>b.toString(16).padStart(2,'0')).join('');
 if(actual!==BLOB)throw Error('SOURCE_CONTENT_MISMATCH');
 const quote='40,000~50,000 Unicode CP(공백·개행 포함)';
 const line=text.split('\n').findIndex(l=>l.includes(quote))+1;
 if(!line)throw Error('SOURCE_QUOTE_MISSING');
 const source=PATH+':'+line+'@'+BLOB;
 return compileContract({head,version:'KS-6.85H',rules:[{id:'H1.CP',kind:'length',min:40000,max:50000,source,quote},...['H1.OTHER','H2','H3','H4','H5','H6','INHERITED'].map(id=>({id,kind:'unimplemented',source:PATH+'@'+BLOB}))]});
}
