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
 "push up":["Push-up","Push Up"],
 "bodyweight squat":["Squat","Bodyweight Squat"],
 "reverse lunge":["Reverse Lunge"],
 "pull up":["Pull-up","Pull Up"],
 "dead bug":["Dead Bug"],
 "resistance band row":["Band Row","Resistance Band Row"],
 "dumbbell row":["Dumbbell Row","One-Arm Dumbbell Row","Single Arm Dumbbell Row"],
 "glute bridge":["Glute Bridge"],
 "hip hinge drill":["Hip Hinge","Hip Hinge Drill"],
 "cat cow mobility":["Cat-Cow Stretch","Cat Cow"],
 "underhand inverted row":["Underhand Inverted Row","Inverted Row Underhand Grip"],
 "bench dip":["Bench Dip","Bench Dip (Knees Bent)"],
 "close grip push up":["Close-Grip Push-up","Close Grip Push Up"],
 "diamond push up":["Diamond Push-up","Diamond Push Up"],
 "pike push up":["Pike Push-up","Pike Push Up"],
 "elevated pike push up":["Feet-Elevated Pike Push-up","Elevated Pike Push Up"],
 "abdominal crunch":["Crunch","Crunch Floor","Abdominal Crunch"],
 "tuck crunch":["Tuck Crunch"],
 "reverse crunch":["Reverse Crunch"],
 "bent knee leg raise":["Bent-Knee Leg Raise","Bent Knee Raise"],
 "side plank":["Side Plank"],
 "bicycle crunch":["Bicycle Crunch","Air Bike"],
 "bird dog":["Bird Dog"],
 "walking lunge":["Walking Lunge"],
 "split squat":["Split Squat","Bulgarian Split Squat"],
 "single leg glute bridge":["Single-Leg Glute Bridge","Single Leg Glute Bridge"],
 "donkey kick":["Donkey Kick"],
 "hamstring walkout":["Hamstring Walkout","Lying Hamstring Walkout","Walkout"],
 "single leg hip hinge":["Single-Leg Romanian Deadlift","Single Leg Hip Hinge"],
 "standing calf raise":["Standing Calf Raise","Bodyweight Standing Calf Raise","Calf Raise"],
 "single leg calf raise":["Single-Leg Calf Raise","Dumbbell Single Leg Calf Raise","One Leg Floor Calf Raise"],
 "feet elevated push up":["Decline Push-up","Feet-Elevated Push-up"],
 "wide grip push up":["Wide Push-up","Wide-Grip Push-up"],
 "incline push up":["Incline Push-up","Incline Push Up"],
 "chest focused dip":["Chest Dip","Chest-Focused Dip"],
 "wide grip pull up":["Wide-Grip Pull-up","Wide Pull Up"],
 "chin up":["Chin-up","Chin Up"],
 "inverted row":["Inverted Row"],
 "scapular pull up":["Scapular Pull-up","Scapular Pull Up"],
 "reverse snow angel":["Reverse Snow Angel"],
 "modified superman hold":["Superman Hold","Modified Superman"],
 "hanging knee raise":["Hanging Knee Raise","Hanging Knee Raises"],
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
const ownGymWords=value=>normalizeOwnGymName(value).split(" ").filter(word=>word&&!["the","a","an","and","with","bodyweight","exercise","drill","mobility","variation"].includes(word));
const ownGymSimilarity=(left,right)=>{
 const a=new Set(ownGymWords(left)),b=new Set(ownGymWords(right));
 if(!a.size||!b.size)return 0;
 const overlap=[...a].filter(word=>b.has(word)).length;
 return overlap/Math.max(a.size,b.size);
};
export function matchOwnGymExercise(exercises,name,aliases=[]){
 const wanted=[name,...aliases,...(OWN_GYM_ALIASES[normalizeOwnGymName(name)]||[])].map(normalizeOwnGymName).filter(Boolean);
 const candidates=exercises.map(item=>({item,names:[item.name,...(Array.isArray(item.aliases)?item.aliases:[])]}));
 const exact=candidates.find(({names})=>names.some(value=>wanted.includes(normalizeOwnGymName(value))));
 if(exact)return exact.item;
 const ranked=candidates.map(candidate=>({...candidate,score:Math.max(...candidate.names.map(value=>Math.max(...wanted.map(query=>ownGymSimilarity(value,query)))))})).sort((a,b)=>b.score-a.score);
 if(!ranked.length||ranked[0].score<0.72||ranked[0].score-(ranked[1]?.score||0)<0.08)return null;
 return ranked[0].item;
}
export async function findOwnGymExercise(name,aliases=[]){
 try{
  const exercises=await loadOwnGymCatalog();
  const match=matchOwnGymExercise(exercises,name,aliases);
  if(!match)return null;
  const femaleGif=match.media?.gifs?.female;
  const maleGif=match.media?.gifs?.male;
  const validGif=(path,gender)=>typeof path==="string"&&path.startsWith("gifs/"+gender+"/")&&path.endsWith(".gif")&&!path.includes("..");
  const femaleValid=validGif(femaleGif,"female"),maleValid=validGif(maleGif,"male");
  const gender=femaleValid?"female":maleValid?"male":null;
  if(!gender)return null;
  const gif=gender==="female"?femaleGif:maleGif;
  const fallbackGender=gender==="female"?(maleValid?"male":null):(femaleValid?"female":null);
  const fallbackPath=fallbackGender==="male"?maleGif:fallbackGender==="female"?femaleGif:null;
  const version=match.media?.versions?.[gender];
  const fallbackVersion=fallbackGender?match.media?.versions?.[fallbackGender]:null;
  const cacheSuffix=value=>typeof value==="string"&&/^[a-f0-9]{6,32}$/i.test(value)?"?v="+encodeURIComponent(value):"";
  return {name:match.name,primary:Array.isArray(match.primary)?match.primary:[],secondary:Array.isArray(match.secondary)?match.secondary:[],url:OWN_GYM_BASE+gif+cacheSuffix(version),fallbackUrl:fallbackPath?OWN_GYM_BASE+fallbackPath+cacheSuffix(fallbackVersion):null,gender,credit:"OwnGym exercise library · CC BY 4.0",source:"https://assets.owngym.app/"};
 }catch(error){return null;}
}
