const OWN_GYM_BASE="https://owngym-assets.pages.dev/";
let ownGymCatalogPromise;
let ownGymCatalog=null;
const normalizeOwnGymName=value=>String(value||"").toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").trim();
const OWN_GYM_ALIASES={
 "mountain pose tadasana":["Mountain Pose","Standing Mountain Pose"],
 "cat cow marjaryasana bitilasana":["Cat-Cow Stretch","Cat Cow","Cat and Cow"],
 "child s pose balasana":["Child's Pose","Child Pose"],
 "downward facing dog adho mukha svanasana":["Downward Dog","Downward-Facing Dog"],
 "warrior ii virabhadrasana ii":["Warrior II","Warrior 2"],
 "triangle pose trikonasana":["Triangle Pose","Triangle Stretch"],
 "bridge pose setu bandha sarvangasana":["Glute Bridge","Bridge"],
 "seated forward bend paschimottanasana":["Seated Forward Bend","Seated Hamstring Stretch"],
 "chair pose utkatasana":["Chair Pose","Bodyweight Squat"],
 "eagle pose garudasana":["Eagle Pose"],
 "warrior iii virabhadrasana iii":["Warrior III","Single Leg Romanian Deadlift"],
 "side plank vasisthasana":["Side Plank"],
 "boat pose navasana":["Boat Pose","V-Up"],
 "half moon ardha chandrasana":["Half Moon Pose"],
 "camel pose ustrasana":["Camel Pose"],
 "pigeon pose preparation eka pada rajakapotasana prep":["Pigeon Pose","Pigeon Stretch","Figure Four Stretch"],
 "crow pose bakasana":["Crow Pose"],
 "wheel pose urdhva dhanurasana":["Wheel Pose","Bridge"],
 "headstand sirsasana":["Headstand"],
 "forearm stand pincha mayurasana":["Forearm Stand"],
 "firefly pose tittibhasana":["Firefly Pose"],
 "eight angle pose astavakrasana":["Eight-Angle Pose"],
 "king pigeon eka pada rajakapotasana":["King Pigeon","Pigeon Pose"],
 "full splits hanumanasana":["Front Split","Splits"],
 "march reach":["Marching in Place","March in Place","March"],
 "step touch":["Side Step","Lateral Step"],
 "heel dig curl":["Standing Hamstring Curl","Hamstring Curl"],
 "side step reach":["Side Step","Lateral Step"],
 "alternating knee lifts":["Standing Knee Raise","High Knees","Knee Raise"],
 "grapevine step":["Grapevine","Side Step"],
 "boxer step":["Boxing","Shadow Boxing"],
 "power march":["Marching in Place","March in Place","High Knees"],
 "alternating side lunges":["Side Lunge","Lateral Lunge"],
 "hamstring curls with arm drives":["Standing Hamstring Curl","Hamstring Curl"],
 "v step with overhead reach":["V Step","Step Up"],
 "skater steps":["Skater Jumps","Lateral Skater"],
 "jumping jacks":["Jumping Jack","Jumping Jacks"],
 "high knees":["High Knees","Running in Place"],
 "squat jumps":["Jump Squat","Squat Jump"],
 "fast feet":["Fast Feet","Running in Place"],
 "skater hops":["Skater Jumps","Lateral Skater"],
 "burpees":["Burpee","Burpees"]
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
  const femaleGif=match.media?.gifs?.female;
  const maleGif=match.media?.gifs?.male;
  const validGif=(path,gender)=>typeof path==="string"&&path.startsWith("gifs/"+gender+"/")&&path.endsWith(".gif")&&!path.includes("..");
  const gender=validGif(femaleGif,"female")?"female":validGif(maleGif,"male")?"male":null;
  if(!gender)return null;
  const gif=gender==="female"?femaleGif:maleGif;
  return {name:match.name,primary:Array.isArray(match.primary)?match.primary:[],secondary:Array.isArray(match.secondary)?match.secondary:[],url:OWN_GYM_BASE+gif,gender,credit:"OwnGym exercise library · CC BY 4.0",source:"https://assets.owngym.app/"};
 }catch(error){return null;}
}
