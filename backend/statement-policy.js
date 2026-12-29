export const statementCategories=['Food','Travel','Shopping','Recharge','Bills','Health','Tea & Snacks','Fuel','Other'];
export function safeMerchants(body){
 const m=body?.merchants;if(!Array.isArray(m)||m.length<1||m.length>80||m.some(s=>typeof s!=='string'||!s.trim()||s.length>300))throw Error('Send 1–80 short merchant descriptions.');
 return m.map(s=>s.replace(/[\w.+-]+@[\w.-]+/g,'[identifier]').replace(/\b\d(?:[ -]?\d){5,}\b/g,'[number]'));
}
export function safeSuggestions(answer,length){
 const seen=new Set();return (Array.isArray(answer?.suggestions)?answer.suggestions:[]).filter(x=>x&&Number.isInteger(x.index)&&x.index>=0&&x.index<length&&statementCategories.includes(x.category)&&x.confidence==='high'&&!seen.has(x.index)&&seen.add(x.index)).map(({index,category})=>({index,category}));
}
