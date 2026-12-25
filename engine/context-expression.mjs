// Select only licensed discourse expressions; never infer a causal relation.
const forms=Object.freeze({sequence:['이어서 ','그 뒤 ','이후 '],cause:['그 결과 ','이에 따라 '],contrast:['그러나 ','반면 '],simultaneous:['그와 동시에 ','한편 '],elaboration:['또한 ','아울러 ']});
export function selectExpression({relation='sequence',sameActor=false,evidence=false,history=[],first=false}={}){
 if(!Object.hasOwn(forms,relation)||typeof sameActor!=='boolean'||typeof evidence!=='boolean'||typeof first!=='boolean'||!Array.isArray(history)||history.some(x=>typeof x!=='string'))throw Error('INVALID_CONTEXT');
 if(first)return {prefix:'',relation:'initial'};
 if(relation!=='sequence'&&!evidence)throw Error('UNSUPPORTED_RELATION');
 const candidates=relation==='sequence'?(sameActor?['이어서 ','계속해서 ']:['그 뒤 ','이후 ']):forms[relation];
 const counts=x=>history.filter(y=>y===x).length;
 const prefix=[...candidates].sort((a,b)=>counts(a)-counts(b)||Number(a===history.at(-1))-Number(b===history.at(-1)))[0];
 return {prefix,relation};
}
