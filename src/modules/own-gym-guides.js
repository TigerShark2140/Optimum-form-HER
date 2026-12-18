const OWN_GYM_BASE="https://owngym-assets.pages.dev/";
let ownGymCatalogPromise;
let ownGymCatalog=null;
const normalizeOwnGymName=value=>String(value||"").normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").trim();
export async function loadOwnGymCatalog(){
 if(ownGymCatalog)return ownGymCatalog;
 if(!ownGymCatalogPromise)ownGymCatalogPromise=fetch(OWN_GYM_BASE+"exercises.json",{mode:"cors",credentials:"omit"}).then(response=>{if(!response.ok)throw new Error("Exercise guide catalogue unavailable");return response.json();}).then(data=>{ownGymCatalog=Array.isArray(data?.exercises)?data.exercises:[];return ownGymCatalog;}).catch(error=>{ownGymCatalogPromise=null;throw error;});
 return ownGymCatalogPromise;
}
export async function findOwnGymExercise(name,aliases=[]){
 try{
  const exercises=await loadOwnGymCatalog();
  const wanted=[name,...aliases].map(normalizeOwnGymName).filter(Boolean);
  let match=exercises.find(item=>[item.name,...(Array.isArray(item.aliases)?item.aliases:[])].some(value=>wanted.includes(normalizeOwnGymName(value))));
  if(!match)return null;
  const gif=match.media?.gifs?.female;
  if(typeof gif!=="string"||!/^gifs\\/female\\/[A-Za-z0-9_-]+\\.gif$/.test(gif))return null;
  return {name:match.name,primary:Array.isArray(match.primary)?match.primary:[],secondary:Array.isArray(match.secondary)?match.secondary:[],url:OWN_GYM_BASE+gif,credit:"OwnGym exercise library · CC BY 4.0",source:"https://assets.owngym.app/"};
 }catch(error){return null;}
}
export const ownGymCredit="Female animated demonstrations and muscle data: OwnGym exercise library (CC BY 4.0), https://assets.owngym.app/";
