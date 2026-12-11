export function normalizeKegelHistory(records){
 if(!Array.isArray(records))return [];
 return records.filter(item=>item&&typeof item==="object"&&item.kind==="session"&&(item.mode==="strength"||item.mode==="relax")&&typeof item.completedAt==="string"&&Number.isFinite(Date.parse(item.completedAt)))
  .map(item=>{const seconds=Number(item.durationSeconds);return {...item,durationSeconds:Number.isFinite(seconds)&&seconds>=0?seconds:0};})
  .sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt));
}
