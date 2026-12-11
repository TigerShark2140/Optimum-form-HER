function validCompletedAt(value){
 if(typeof value!=="string"||!Number.isFinite(Date.parse(value)))return false;
 const match=/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(value);
 if(!match)return false;
 const calendar=new Date(0);
 calendar.setUTCFullYear(Number(match[1]),Number(match[2])-1,Number(match[3]));
 calendar.setUTCHours(0,0,0,0);
 return calendar.getUTCFullYear()===Number(match[1])&&calendar.getUTCMonth()+1===Number(match[2])&&calendar.getUTCDate()===Number(match[3]);
}
export function normalizeKegelHistory(records){
 if(!Array.isArray(records))return [];
 return records.filter(item=>item&&typeof item==="object"&&item.kind==="session"&&(item.mode==="strength"||item.mode==="relax")&&validCompletedAt(item.completedAt))
  .map(item=>{const seconds=Number(item.durationSeconds);return {...item,durationSeconds:Number.isFinite(seconds)&&seconds>=0?seconds:0};})
  .sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt));
}
