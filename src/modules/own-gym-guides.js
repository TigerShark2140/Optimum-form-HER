const OWN_GYM_BASE="https://owngym-assets.pages.dev/";
let ownGymCatalogPromise;
let ownGymCatalog=null;
const normalizeOwnGymName=value=>String(value||"").toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").trim();
const OWN_GYM_ALIASES={
 "cat cow mobility":["Cat-Cow Stretch"],
 "child s pose balasana":["Child's Pose"]
};
export async function loadOwnGymCatalog(){
 if(ownGymCatalog)return ownGymCatalog;
 if(!ownGymCatalogPromise)ownGymCatalogPromise=fetch(OWN_GYM_BASE+"exercises.json",{mode:"cors",credentials:"omit"}).then(response=>{if(!response.ok)throw new Error("Exercise guide catalogue unavailable");return response.json();}).then(data=>{ownGymCatalog=Array.isArray(data?.exercises)?data.exercises:[];return ownGymCatalog;}).catch(error=>{ownGymCatalogPromise=null;throw error;});
 return ownGymCatalogPromise;
}
export async function findOwnGymExercise(name,aliases=[]){
 try{
  const exercises=await loadOwnGymCatalog();
  const wanted=[name,...aliases,...(OWN_GYM_ALIASES[normalizeOwnGymName(name)]||[])].map(normalizeOwnGymName).filter(Boolean);
  const match=exercises.find(item=>[item.name,...(Array.isArray(item.aliases)?item.aliases:[])].some(value=>wanted.includes(normalizeOwnGymName(value))));
  if(!match)return null;
  const gif=match.media?.gifs?.female;
  if(typeof gif!=="string"||!gif.startsWith("gifs/female/")||!gif.endsWith(".gif")||gif.includes(".."))return null;
  return {name:match.name,primary:Array.isArray(match.primary)?match.primary:[],secondary:Array.isArray(match.secondary)?match.secondary:[],url:OWN_GYM_BASE+gif,credit:"OwnGym exercise library · CC BY 4.0",source:"https://assets.owngym.app/"};
 }catch(error){return null;}
}
