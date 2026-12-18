import { getAllRecords, getRecord, putRecord, deleteRecord } from "../core/database.js";
import { keepScreenAwake, allowScreenToSleep } from "./screen-wake.js";
import { playTrainingCue } from "./training-cues.js";
import { findOwnGymExercise } from "./own-gym-guides.js";

const commonsPhoto=name=>"https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(name)+"?width=900";

const LIBRARIES={
 aerobics:{
  title:"Aerobics",filters:["All","Beginner","Intermediate","Advanced","Low impact","Dance","Intervals","Endurance"],
  moves:[
   ["March & Reach","Low impact",4,"March in place, lifting each foot comfortably while reaching both arms forward and then overhead in a smooth rhythm.","Keep the march slow, shorten the reach and hold a stable chair if needed.","Beginner"],
   ["Step Touch","Low impact",5,"Step your right foot out to the side, bring the left foot beside it, then reverse direction. Swing your arms naturally.","Take smaller steps and keep both feet close to the floor.","Beginner"],
   ["Heel Dig & Curl","Low impact",5,"Tap one heel forward with toes lifted, return to centre, then curl that heel gently toward your seat. Alternate sides.","Make the heel curl small or perform only the forward heel digs.","Beginner"],
   ["Side Step & Reach","Low impact",5,"Step to the right while reaching both hands gently to the right, return to centre, and repeat to the left.","Keep reaches below shoulder height and reduce the side step.","Beginner"],
   ["Alternating Knee Lifts","Low impact",5,"Lift one knee toward hip height while bringing the opposite hand toward it. Lower with control and switch sides.","Lift the knee only a few inches and use a chair for balance.","Beginner"],
   ["Grapevine Step","Dance",6,"Step right, cross the left foot behind, step right again and tap the left foot in. Repeat toward the left.","Replace the cross-behind step with a simple side step and tap.","Beginner"],
   ["Boxer Step","Dance",6,"Shift your weight gently from foot to foot while alternating relaxed forward punches. Keep your knees soft and torso upright.","Keep both feet planted and make the punches smaller and slower.","Intermediate"],
   ["Power March","Endurance",7,"March briskly in place with deliberate opposite-arm drives. Maintain an even rhythm and land softly.","Return to a comfortable march and lower the knees.","Intermediate"],
   ["Alternating Side Lunges","Intervals",7,"Step wide to the right, bend the right knee while sending hips back, then push to centre. Repeat to the left.","Use a shallow side shift, keep the range small and hold a support.","Intermediate"],
   ["Hamstring Curls with Arm Drives","Dance",6,"Alternate curling each heel toward your glutes while pulling both elbows down beside your ribs. Keep the movement rhythmic.","Use a small heel lift and gentle arm pulls.","Intermediate"],
   ["V-Step with Overhead Reach","Dance",6,"Step one foot diagonally forward and out, follow with the other foot, then step back together one foot at a time. Reach arms overhead on the forward steps.","Keep the V small and reach only to chest height.","Intermediate"],
   ["Skater Steps","Intervals",7,"Step laterally onto one foot while the other leg sweeps lightly behind. Swing arms naturally, then change sides.","Keep it as a side step and toe tap; do not hop or cross deeply.","Intermediate"],
   ["Jumping Jacks","Intervals",6,"Jump both feet apart as arms arc overhead, then jump feet together as arms lower. Land quietly with knees soft.","Use step jacks: step one foot out at a time and raise arms without jumping.","Advanced"],
   ["High Knees","Intervals",5,"Jog in place while driving alternating knees upward and pumping opposite arms. Keep the torso tall and land lightly.","Turn the jog into a brisk march and lift knees only as high as comfortable.","Advanced"],
   ["Squat Jumps","Intervals",6,"Sit hips back into a controlled squat, then drive through both feet to jump vertically. Land softly and absorb the landing into the next squat.","Perform quick bodyweight squats without leaving the floor, or use a shallow squat.","Advanced"],
   ["Fast Feet","Intervals",5,"Run in place with short, rapid steps while keeping knees softly bent and arms moving in opposition.","Slow to a steady march and focus on controlled foot placement.","Advanced"],
   ["Skater Hops","Intervals",6,"Hop laterally from one foot to the other, reaching the free leg diagonally behind and swinging arms for balance. Land softly before changing direction.","Use wide side steps with a trailing toe tap instead of hopping.","Advanced"],
   ["Burpees","Intervals",6,"From standing, squat and place hands on the floor, step or jump feet back to a strong plank, return feet forward and stand tall. Add a jump only if controlled.","Step one foot back at a time, use a sturdy elevated surface for hands, and stand without a jump.","Advanced"]
  ],
  routines:[
   ["Gentle Aerobics","Beginner",18,["March & Reach","Step Touch","Heel Dig & Curl","Side Step & Reach","Alternating Knee Lifts","Grapevine Step"],"Six distinct low-impact movements to build rhythm and confidence."],
   ["Cardio & Coordination","Intermediate",22,["Boxer Step","Power March","Alternating Side Lunges","Hamstring Curls with Arm Drives","V-Step with Overhead Reach","Skater Steps"],"Moderate cardio with lateral movement, coordination and varied arm patterns."],
   ["High-Energy Conditioning","Advanced",20,["Jumping Jacks","High Knees","Squat Jumps","Fast Feet","Skater Hops","Burpees"],"A challenging interval-style sequence. Use the listed low-impact modifications whenever needed."]
  ]
 },
 yoga:{
  title:"Yoga",filters:["All","Beginner","Intermediate","Advanced","Mobility","Balance","Strength","Flexibility","Restorative"],
  moves:[
   ["Mountain Pose — Tadasana","Gentle",2,"Stand with feet grounded about hip-width apart. Distribute weight evenly, soften the knees, lengthen through the crown of the head and relax the shoulders. Breathe steadily.","Practise seated with both feet grounded, or stand beside a wall for balance.","Beginner",commonsPhoto("Mr-yoga-mountain-pose-1.jpg"),"Mr. Yoga · CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Mr-yoga-mountain-pose-1.jpg"],
   ["Cat–Cow — Marjaryasana–Bitilasana","Mobility",3,"Start on hands and knees with wrists under shoulders and knees under hips. Exhale and gently round the spine for Cat; inhale and softly broaden the chest for Cow. Move slowly with the breath.","Use a smaller spinal range or perform the movement seated with hands on thighs.","Beginner",commonsPhoto("Yoga at Your Park - Bidalasana.jpg"),"Mary O’Neill · Public domain (U.S. federal work)","https://commons.wikimedia.org/wiki/File:Yoga_at_Your_Park_-_Bidalasana.jpg"],
   ["Child’s Pose — Balasana","Restorative",3,"Kneel on a mat, bring the big toes toward one another and ease the hips back only as far as comfortable. Rest the torso forward and breathe without forcing the stretch.","Place a cushion beneath the torso or knees; keep hips higher if knees or ankles feel compressed.","Beginner","https://raw.githubusercontent.com/jreinjr/yoga-pose-photos/main/childs-pose.jpg","Iveto · CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Balasana.JPG"],
   ["Downward-Facing Dog — Adho Mukha Svanasana","Mobility",2,"From hands and knees, tuck the toes and lift the hips up and back. Keep the spine long and knees softly bent; press through the hands without forcing the heels down.","Bend the knees generously or practise a standing version with hands on a wall.","Beginner","https://raw.githubusercontent.com/jreinjr/yoga-pose-photos/main/downward-dog.jpg","Iveto · CC BY 3.0","https://commons.wikimedia.org/wiki/File:Downward-Facing-Dog.JPG"],
   ["Warrior II — Virabhadrasana II","Strength",2,"Stand with feet wide. Turn the front foot outward, bend the front knee over the ankle within a comfortable range and extend arms at shoulder height. Keep the torso upright.","Shorten the stance, reduce the knee bend and rest hands on hips if shoulder fatigue occurs.","Beginner","https://raw.githubusercontent.com/jreinjr/yoga-pose-photos/main/warrior-2.jpg","lululemon athletica · CC BY 2.0","https://commons.wikimedia.org/wiki/File:Virabhadrasana_II_-_Warrior_II_Pose.jpg"],
   ["Triangle Pose — Trikonasana","Mobility",2,"Stand wide with the front foot turned out. Reach forward and hinge gently over the front leg, resting the lower hand on the shin or a block while the upper arm reaches upward.","Use a block or chair for the lower hand and keep the top hand on the hip if balance is uncertain.","Beginner","https://raw.githubusercontent.com/jreinjr/yoga-pose-photos/main/triangle.jpg","Thamizhpparithi Maari · CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:A_style_of_Trikonasana_1.JPG"],
   ["Bridge Pose — Setu Bandha Sarvangasana","Strength",3,"Lie on your back with knees bent and feet hip-width apart. Press through the feet and lift the hips only as high as comfortable, keeping knees aligned. Lower slowly.","Use a small hip lift or practise gentle pelvic tilts with the spine resting on the mat.","Beginner","https://raw.githubusercontent.com/jreinjr/yoga-pose-photos/main/bridge.jpg","Biswarup Ganguly · CC BY 3.0","https://commons.wikimedia.org/wiki/File:Setubandhasana_oblique_view.JPG"],
   ["Seated Forward Bend — Paschimottanasana","Flexibility",3,"Sit with legs extended and spine tall. Hinge from the hips and slide hands along the legs only as far as comfortable. Keep the back long and breathe easily.","Bend the knees and sit on a folded blanket; use a strap around the feet without pulling.","Beginner",commonsPhoto("Flickr - Nicholas T - Practice.jpg"),"Nicholas A. Tonelli · CC BY 2.0","https://commons.wikimedia.org/wiki/File:Flickr_-_Nicholas_T_-_Practice.jpg"],

   ["Chair Pose — Utkatasana","Strength",2,"Stand with feet together or hip-width apart. Bend the knees and send hips back as if sitting into a chair. Keep weight balanced through the feet and arms lifted only as comfortable.","Use a shallow bend and place a chair behind you as a depth guide.","Intermediate",commonsPhoto("Utkatasana Side View.jpg"),"lululemon athletica · CC BY 2.0","https://commons.wikimedia.org/wiki/File:Utkatasana_Side_View.jpg"],
   ["Eagle Pose — Garudasana","Balance",2,"Stand tall and soften one knee. Cross the other thigh over it, keeping toes on the floor or wrapping the foot if available. Cross arms at the elbows and lift forearms gently.","Keep the lifted toes on the floor like a kickstand and simply cross the arms or hug the shoulders.","Intermediate",commonsPhoto("Garuḍāsana - Eagle Pose 2 in side view.jpg"),"lululemon athletica · CC BY 2.0","https://commons.wikimedia.org/wiki/File:Garu%E1%B8%8D%C4%81sana_-_Eagle_Pose_2_in_side_view.jpg"],
   ["Warrior III — Virabhadrasana III","Balance",2,"From standing, shift weight into one foot and hinge the torso forward as the opposite leg extends behind. Keep hips level and lengthen through the crown and lifted heel.","Keep fingertips on a wall or chair and let the lifted toes lightly touch the floor.","Intermediate",commonsPhoto("Tuladandasana.jpg"),"Drchirag Patel · CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Tuladandasana.jpg"],
   ["Side Plank — Vasisthasana","Strength",2,"Begin in a strong plank, rotate onto one hand and the outer edge of the same foot, and stack or stagger the feet. Lift hips and extend the top arm only if stable.","Lower the bottom knee to the mat and keep the supporting hand under the shoulder.","Intermediate",commonsPhoto("Mr-yoga-side-plank.jpg"),"Mr. Yoga · CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Mr-yoga-side-plank.jpg"],
   ["Boat Pose — Navasana","Strength",2,"Sit with knees bent and feet grounded. Lean back slightly while lengthening the spine; lift one foot at a time, then both if controlled. Keep the chest open and breathe.","Keep toes on the floor or hold behind the thighs; avoid rounding the lower back.","Intermediate",commonsPhoto("Navasana Boat Pose Yoga Pose.jpg"),"MilenaGlebova1989 · CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Navasana_Boat_Pose_Yoga_Pose.jpg"],
   ["Half Moon — Ardha Chandrasana","Balance",2,"From Triangle, bend the front knee slightly and place the lower hand on a block. Shift weight into the front foot and lift the back leg until the body opens sideways. Keep gaze down if needed.","Keep the lower hand on a chair or block and the lifted foot closer to the floor.","Intermediate",commonsPhoto("Ardha Chandrasana.jpg"),"Nikiwiki242 · CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Ardha_Chandrasana.jpg"],
   ["Camel Pose — Ustrasana","Flexibility",2,"Kneel with knees hip-width apart and hands on the hips. Lengthen the spine, gently lift the chest and lean back only as far as comfortable. Keep the neck neutral.","Keep hands on the pelvis or rest them on blocks beside the ankles; avoid dropping the head back.","Intermediate",commonsPhoto("Yoga asana Jean Paul Finne Ustrasana.jpg"),"Lilian White · CC BY 2.0","https://commons.wikimedia.org/wiki/File:Yoga_asana_Jean_Paul_Finne_Ustrasana.jpg"],
   ["Pigeon Pose Preparation — Eka Pada Rajakapotasana prep","Flexibility",2,"From hands and knees, bring one knee forward behind the wrist and angle the shin comfortably. Extend the other leg behind and keep hips supported and level. Fold forward only if comfortable.","Place a folded blanket beneath the front hip or practise a supine figure-four stretch instead.","Intermediate",commonsPhoto("Kapotasana - Pigeon pose.jpg"),"Barry Silver · CC BY 2.0","https://commons.wikimedia.org/wiki/File:Kapotasana_-_Pigeon_pose.jpg"],

   ["Crow Pose — Bakasana","Strength",1,"Start in a low squat with hands shoulder-width apart. Spread fingers, bend elbows slightly and rest knees high on the upper arms. Shift weight forward gradually; lift one foot at a time only when balanced.","Keep toes on the floor and practise the forward weight shift without lifting both feet.","Advanced",commonsPhoto("Bakasana , crow pose.jpg"),"Drchirag · CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Bakasana_,_crow_pose.jpg"],
   ["Wheel Pose — Urdhva Dhanurasana","Flexibility",1,"Lie on your back with knees bent and feet grounded. Place hands beside ears, fingers toward shoulders. Press up only if shoulders, wrists and back are prepared; breathe steadily and exit slowly.","Practise Bridge Pose or a supported chest-opening bridge instead. Do not force the backbend.","Advanced",commonsPhoto("Leslie kaminoff doing urdhva dhanurasana.jpg"),"Akhlispurnomo · CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Leslie_kaminoff_doing_urdhva_dhanurasana.jpg"],
   ["Headstand — Sirsasana","Balance",1,"This is an advanced inversion. Learn alignment, shoulder support and safe entry with a qualified yoga teacher and appropriate supervision. Never place full body weight on the neck.","Use Dolphin Pose or a supported legs-up position instead; do not attempt an unsupported headstand alone.","Advanced",commonsPhoto("Sirsasana Yoga Yajnavalkya Mukta Posture.jpg"),"Neeta Lind · CC BY 2.0","https://commons.wikimedia.org/wiki/File:Sirsasana_Yoga_Yajnavalkya_Mukta_Posture.jpg"],
   ["Forearm Stand — Pincha Mayurasana","Strength",1,"Practise against a clear wall with forearms shoulder-width apart. Press the floor away, engage the core and lift only when shoulder strength and balance are well developed. Use a spotter.","Practise Dolphin Pose with feet on the floor or a wall-supported L-shape; do not kick up without supervision.","Advanced",commonsPhoto("Pincha Mayurasana (variant).jpg"),"Padaguan · CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Pincha_Mayurasana_(variant).jpg"],
   ["Firefly Pose — Tittibhasana","Strength",1,"From a wide-legged squat, place hands on the floor and work shoulders beneath the thighs. Shift weight into the hands and extend legs only if wrists, shoulders and hamstrings are prepared.","Keep feet grounded and practise the shoulder-under-thigh position without lifting.","Advanced",commonsPhoto("Mr-yoga-firefly-pose-1.jpg"),"Mr. Yoga · CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Mr-yoga-firefly-pose-1.jpg"],
   ["Eight-Angle Pose — Astavakrasana","Strength",1,"Begin seated and place one leg high over the upper arm. Set both hands firmly on the floor, engage the core and lift only when stable. Extend legs to the side without forcing the joints.","Practise the seated leg-over-arm setup with both hands supported and feet remaining on the floor.","Advanced",commonsPhoto("Astavakrasana.jpg"),"Jemasty · CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Astavakrasana.jpg"],
   ["King Pigeon — Eka Pada Rajakapotasana","Flexibility",1,"This deep backbend requires advanced hip, shoulder and spinal mobility. Work through preparatory pigeon variations with a qualified teacher; never pull the foot toward the head or force the lower back.","Use supported Pigeon Pose or a gentle supine figure-four stretch instead.","Advanced",commonsPhoto("Kapotasana-Yoga-Posture-Pigeon.jpg"),"Jfbongarçon · CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Kapotasana-Yoga-Posture-Pigeon.jpg"],
   ["Full Splits — Hanumanasana","Flexibility",1,"Begin from a low lunge and slide the front heel forward gradually while the back knee moves behind. Support both sides with blocks and stop well before pain or strain.","Keep the front knee bent in a low lunge or use blocks under the hands and hips; never bounce into the stretch.","Advanced",commonsPhoto("Hanumanasana with a yoga wheel.jpg"),"Akhlispurnomo · CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Hanumanasana_with_a_yoga_wheel.jpg"]
  ],
  routines:[
   ["Beginner Yoga Foundations","Beginner",18,["Mountain Pose — Tadasana","Cat–Cow — Marjaryasana–Bitilasana","Child’s Pose — Balasana","Downward-Facing Dog — Adho Mukha Svanasana","Warrior II — Virabhadrasana II","Triangle Pose — Trikonasana","Bridge Pose — Setu Bandha Sarvangasana","Seated Forward Bend — Paschimottanasana"],"Eight accessible poses for posture, gentle mobility, balance and foundational strength."],
   ["Intermediate Balance & Strength","Intermediate",18,["Chair Pose — Utkatasana","Eagle Pose — Garudasana","Warrior III — Virabhadrasana III","Side Plank — Vasisthasana","Boat Pose — Navasana","Half Moon — Ardha Chandrasana","Camel Pose — Ustrasana","Pigeon Pose Preparation — Eka Pada Rajakapotasana prep"],"Build coordination, controlled strength and flexibility with supported variations available."],
   ["Advanced Yoga Progressions","Advanced",12,["Crow Pose — Bakasana","Wheel Pose — Urdhva Dhanurasana","Headstand — Sirsasana","Forearm Stand — Pincha Mayurasana","Firefly Pose — Tittibhasana","Eight-Angle Pose — Astavakrasana","King Pigeon — Eka Pada Rajakapotasana","Full Splits — Hanumanasana"],"Advanced skills only. Inversions and deep backbends require preparation, clear space and qualified supervision."]
  ]
 }
};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(16).slice(2);
const photoId=(kind,name)=>"movement-reference-photo:"+kind+":"+name;
const videoId=(kind,name)=>"movement-reference-video:"+kind+":"+name;
async function readMovementVideo(file){
 if(!file||!file.type?.startsWith("video/"))throw new Error("Please choose a video file.");
 if(file.size>6*1024*1024)throw new Error("Choose a short video smaller than 6 MB to keep local storage manageable.");
 const objectUrl=URL.createObjectURL(file);
 try{
  const duration=await new Promise((resolve,reject)=>{const probe=document.createElement("video");probe.preload="metadata";probe.onloadedmetadata=()=>resolve(probe.duration);probe.onerror=()=>reject(new Error("This video format could not be read. Try an MP4 or iPhone video."));probe.src=objectUrl;});
  if(!Number.isFinite(duration)||duration<2.8||duration>5.2)throw new Error("Please choose or record a clip approximately 3–5 seconds long.");
 }finally{URL.revokeObjectURL(objectUrl);}
 return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error("The selected video could not be read."));reader.onload=()=>resolve(String(reader.result||""));reader.readAsDataURL(file);});
}
export function safeMovementPhotoDataUrl(value){return typeof value==="string"&&value.length<=350000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)?value:"";}
async function optimizeMovementPhoto(file){
 if(!file||!file.type?.startsWith("image/"))throw new Error("Please choose an image file.");
 if(file.size>15*1024*1024)throw new Error("Choose an image smaller than 15 MB.");
 const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error("The image could not be read."));reader.onload=()=>resolve(String(reader.result||""));reader.readAsDataURL(file);});
 const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error("Try choosing a JPEG or PNG image."));img.src=dataUrl;});
 const scale=Math.min(1,1400/Math.max(image.naturalWidth,image.naturalHeight));
 const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
 const context=canvas.getContext("2d");if(!context)throw new Error("Image resizing is not available.");
 context.drawImage(image,0,0,canvas.width,canvas.height);
 let working=canvas,optimized=working.toDataURL("image/jpeg",0.76);
 for(let attempt=0;optimized.length>350000&&attempt<4;attempt++){
  const smaller=document.createElement("canvas"),factor=0.78;
  smaller.width=Math.max(1,Math.round(working.width*factor));smaller.height=Math.max(1,Math.round(working.height*factor));
  const smallerContext=smaller.getContext("2d");if(!smallerContext)break;
  smallerContext.drawImage(working,0,0,smaller.width,smaller.height);working=smaller;
  optimized=working.toDataURL("image/jpeg",attempt===3?0.48:0.62);
 }
 if(optimized.length>350000)throw new Error("This image is still too large after compression. Choose a smaller or simpler image.");
 return optimized;
}

export async function renderMovementCentre(root,kind){
 if(!root||!LIBRARIES[kind])return;
 const data=LIBRARIES[kind];
 let filter="All",query="",routine=null,index=0,started=0,timer=null,running=false,lastTick=0,pausedTotal=0,pauseStarted=0,screenChangeHandler=null,photosLoaded=false;\n let femaleGuides={},femaleGuidesLoaded=false;
 let remainingByIndex=[],completedMoves=new Set(),skippedMoves=new Set(),visibilityHandler=null,pageHideHandler=null,photoRecords={},videoRecords={},routineIndex=-1,activeMovementId="active-movement-"+kind;let pendingCompletionRecord=null;
 const history=async()=>(await getAllRecords("workouts")).filter(x=>x?.kind==="session"&&x.trainingStyle===kind&&Number.isFinite(new Date(x.completedAt).getTime())).sort((a,b)=>new Date(b.completedAt)-new Date(a.completedAt));
 const persistMovement=async()=>{
  if(!routine)return;
  await putRecord("workouts",{id:activeMovementId,kind:"active-session",trainingStyle:kind,routineIndex,movementIndex:index,title:routine[0],startedAt:new Date(started).toISOString(),pausedTotal,remainingByIndex:[...remainingByIndex],completedMoves:[...completedMoves],skippedMoves:[...skippedMoves],updatedAt:new Date().toISOString()});
 };
 const showMovementSaveWarning=(message,retry)=>{
  let warning=root.querySelector("#movement-save-warning");
  if(!warning){warning=document.createElement("p");warning.id="movement-save-warning";warning.className="inline-notice";warning.setAttribute("role","alert");root.querySelector(".movement-session")?.append(warning);}
  if(warning)warning.textContent=message;
  let button=root.querySelector("#movement-save-retry");
  if(!button){button=document.createElement("button");button.id="movement-save-retry";button.type="button";button.className="button secondary";button.textContent="Retry saving progress";root.querySelector(".movement-session")?.append(button);}
  if(button)button.onclick=()=>void retry();
 };
 const clearMovementSaveWarning=()=>{
  root.querySelector("#movement-save-warning")?.remove();
  root.querySelector("#movement-save-retry")?.remove();
 };
 const persistMovementSafely=async()=>{
  try{await persistMovement();clearMovementSaveWarning();return true;}
  catch(error){
   console.error("Movement session save:",error);
   if(running){const elapsed=Math.floor((Date.now()-lastTick)/1000);remainingByIndex[index]=Math.max(0,(remainingByIndex[index]??0)-Math.max(0,elapsed));pauseStarted=Date.now();await stopTimer();}
   else if(!pauseStarted)pauseStarted=Date.now();
   updateTimerUi();
   showMovementSaveWarning("Your programme has been paused because progress could not be saved. The last saved checkpoint is still available. Check device storage, then retry.",()=>void persistMovementSafely());
   return false;
  }
 };
 const stopTimer=async()=>{
  if(timer){clearInterval(timer);timer=null;}
  running=false;lastTick=0;
  await allowScreenToSleep();
 };
 const currentMove=()=>routine?data.moves.find(m=>m[0]===routine[3][index]):null;
 const updateTimerUi=()=>{
  const move=currentMove();if(!move)return;
  const clock=root.querySelector("#movement-clock"),toggle=root.querySelector("#movement-timer-toggle"),status=root.querySelector("#movement-timer-status");
  const seconds=Math.max(0,remainingByIndex[index]??move[2]*60);
  if(clock)clock.textContent=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
  if(toggle)toggle.textContent=running?"Pause timer":seconds===0?"Restart timer":seconds===move[2]*60?"Start timer":"Resume timer";
  if(status)status.textContent=seconds===0?"Timer complete. Mark this movement complete or restart the timer.":running?"Timer running. Keep your pace comfortable.":"Timer paused. You can restart or complete this movement when ready.";
 };
 const pauseTimer=async()=>{
  if(running){const elapsed=Math.floor((Date.now()-lastTick)/1000);remainingByIndex[index]=Math.max(0,(remainingByIndex[index]??0)-elapsed);pauseStarted=Date.now();}
  await stopTimer();updateTimerUi();
 };
 const startTimer=async()=>{
  const move=currentMove();if(!move)return;
  if((remainingByIndex[index]??move[2]*60)<=0)remainingByIndex[index]=move[2]*60;
  if(pauseStarted){pausedTotal+=Date.now()-pauseStarted;pauseStarted=0;}
  running=true;lastTick=Date.now();void keepScreenAwake();void playTrainingCue("Movement timer started",{area:kind});
  timer=setInterval(()=>{
   if(!running)return;
   const elapsed=Math.floor((Date.now()-lastTick)/1000);
   if(elapsed<1)return;
   lastTick=Date.now();remainingByIndex[index]=Math.max(0,(remainingByIndex[index]??0)-elapsed);
   if(remainingByIndex[index]<=0){
    clearInterval(timer);timer=null;running=false;void allowScreenToSleep();void playTrainingCue("Movement timer complete",{area:kind});
   }
   updateTimerUi();
   void persistMovementSafely();
  },250);
  updateTimerUi();
 };
 const removeSessionListeners=()=>{
  if(visibilityHandler)document.removeEventListener("visibilitychange",visibilityHandler);
  if(pageHideHandler)window.removeEventListener("pagehide",pageHideHandler);
  if(screenChangeHandler)window.removeEventListener("optimum-form-screen-change",screenChangeHandler);
  visibilityHandler=null;pageHideHandler=null;screenChangeHandler=null;
 };
 const render=async()=>{
  if(!photosLoaded){
   const savedProgress=await getAllRecords("progress");
   photoRecords=Object.fromEntries(savedProgress.filter(record=>record?.kind==="movement-reference-photo"&&record.trainingStyle===kind&&typeof record.movementName==="string"&&safeMovementPhotoDataUrl(record.dataUrl)).map(record=>[record.movementName,{...record,dataUrl:safeMovementPhotoDataUrl(record.dataUrl)}]));
   videoRecords=Object.fromEntries(savedProgress.filter(record=>record?.kind==="movement-reference-video"&&record.trainingStyle===kind&&typeof record.movementName==="string"&&typeof record.dataUrl==="string"&&/^data:video\/(?:mp4|quicktime|webm|x-m4v);base64,/.test(record.dataUrl)&&record.dataUrl.length<=8500000).map(record=>[record.movementName,record]));
   photosLoaded=true;
  }
  const sessions=await history(),moves=data.moves.filter(m=>(filter==="All"||m[1]===filter||m[5]===filter)&&(!query||m[0].toLowerCase().includes(query)));\n  if(!femaleGuidesLoaded){const results=await Promise.all(data.moves.map(async move=>[move[0],await findOwnGymExercise(move[0])]));femaleGuides=Object.fromEntries(results.filter(entry=>entry[1]));femaleGuidesLoaded=true;}
  root.innerHTML='<div class="movement-centre"><section class="movement-panel"><h3>Guided programmes</h3><p class="muted small-copy">Each programme is a complete sequence with a timer for each movement. Adjust the range and pace to suit your day; skip any movement that does not feel right.</p><div class="movement-routines">'+data.routines.map((r,i)=>'<article class="movement-routine"><span class="pill">'+esc(r[1])+'</span><h4>'+esc(r[0])+'</h4><p class="muted small-copy">'+esc(r[4])+'</p><p class="movement-meta">'+r[2]+' min · '+r[3].length+' movements</p><button class="button primary" type="button" data-routine="'+i+'">Start programme</button></article>').join("")+'</div></section><section class="movement-panel"><h3>Movement library</h3><label class="movement-search">Search movements<input id="movement-query" type="search" placeholder="Find a movement" value="'+esc(query)+'"></label><div class="filter-row">'+data.filters.map(f=>'<button class="filter-chip '+(f===filter?'selected':'')+'" type="button" data-filter="'+esc(f)+'">'+esc(f)+'</button>').join("")+'</div><div class="movement-library">'+moves.map(m=>{const photo=photoRecords[m[0]],video=videoRecords[m[0]];return '<details class="movement-card"><summary><strong>'+esc(m[0])+'</strong><span>'+esc(m[5]||m[1])+' · '+m[2]+' min</span></summary>'+(video?'<figure class="movement-personal-photo movement-personal-video"><video src="'+esc(video.dataUrl)+'" autoplay muted loop playsinline webkit-playsinline preload="metadata" aria-label="Looping demonstration video for '+esc(m[0])+'"></video><figcaption>YOUR LOOPING DEMONSTRATION VIDEO</figcaption></figure>':photo?'<figure class="movement-personal-photo"><img src="'+esc(photo.dataUrl)+'" alt="Demonstration for '+esc(m[0])+'"><figcaption>YOUR DEMONSTRATION PHOTO</figcaption></figure>':femaleGuides[m[0]]?'<figure class="movement-personal-photo movement-female-animation"><img loading="lazy" decoding="async" src="'+esc(femaleGuides[m[0]].url)+'" alt="Female animated demonstration of '+esc(m[0])+'"><figcaption>FEMALE DEMONSTRATION · '+esc(femaleGuides[m[0]].credit)+' · <a href="'+esc(femaleGuides[m[0]].source)+'" target="_blank" rel="noopener noreferrer">Source &amp; licence</a></figcaption></figure><p class="muted small-copy"><strong>Primary muscles:</strong> '+esc(femaleGuides[m[0]].primary.join(", ")||"See movement instructions")+'</p><p class="muted small-copy"><strong>Supporting muscles:</strong> '+esc(femaleGuides[m[0]].secondary.join(", ")||"—")+'</p>':m[6]?'<figure class="movement-personal-photo movement-reference-photo"><img loading="lazy" src="'+esc(m[6])+'" alt="Person demonstrating '+esc(m[0])+'"><figcaption>REFERENCE PHOTO · '+esc(m[7]||"Image credit")+' · <a href="'+esc(m[8]||"#")+'" target="_blank" rel="noopener noreferrer">Image source &amp; licence</a></figcaption></figure>':'<p class="muted small-copy">No reference photo is currently available.</p>')+'<p>'+esc(m[3])+'</p><p class="muted small-copy"><strong>Adaptation:</strong> '+esc(m[4])+'</p><label class="button secondary movement-photo-picker">Choose / Take Photo<input type="file" accept="image/*" data-movement-photo="'+esc(m[0])+'" aria-label="Choose demonstration photo"></label><label class="button secondary movement-photo-picker">Choose / Record 3–5 sec video<input type="file" accept="video/*" capture="environment" data-movement-video="'+esc(m[0])+'" aria-label="Choose or record a short looping video"></label>'+(photo?'<button type="button" class="text-button" data-movement-photo-reset="'+esc(m[0])+'">Remove photo</button>':'')+(video?'<button type="button" class="text-button" data-movement-video-reset="'+esc(m[0])+'">Remove looping video</button>':'')+'<p class="muted small-copy">Videos must be approximately 3–5 seconds and under 6 MB. Saved on this device, available offline and included in encrypted backups. Videos loop silently.</p></details>';}).join("")+'</div></section><section class="movement-panel"><h3>My '+data.title+' history</h3><div class="progress-metrics"><article><span>Completed sessions</span><strong>'+sessions.length+'</strong></article><article><span>Total minutes</span><strong>'+sessions.reduce((n,s)=>{const minutes=Number(s.durationMinutes);return n+(Number.isFinite(minutes)&&minutes>0?minutes:0);},0)+'</strong></article><article><span>Last 30 days</span><strong>'+sessions.filter(s=>{const age=Date.now()-new Date(s.completedAt).getTime();return age>=0&&age<30*86400000;}).length+'</strong></article></div>'+(sessions.length?'<ul class="movement-history">'+sessions.slice(0,8).map(s=>'<li><span><strong>'+esc(s.title)+'</strong><small>'+new Date(s.completedAt).toLocaleDateString()+'</small></span><strong>'+Number(s.durationMinutes||0)+' min</strong></li>').join("")+'</ul>':'<p class="muted small-copy">Completed programmes will appear here and in My Progress.</p>')+'</section></div>';
  root.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;void render();}));
  root.querySelector("#movement-query").addEventListener("input",e=>{query=e.target.value.trim().toLowerCase();const p=e.target.selectionStart;void render().then(()=>{const q=root.querySelector("#movement-query");q.focus();q.setSelectionRange(p,p);});});
  root.querySelectorAll("[data-routine]").forEach(b=>b.addEventListener("click",()=>begin(Number(b.dataset.routine))));
  root.querySelectorAll("[data-movement-photo]").forEach(input=>input.addEventListener("change",async()=>{const file=input.files?.[0];if(!file)return;input.disabled=true;try{const name=input.dataset.movementPhoto,dataUrl=await optimizeMovementPhoto(file),record={id:photoId(kind,name),kind:"movement-reference-photo",trainingStyle:kind,movementName:name,dataUrl,updatedAt:new Date().toISOString()};await putRecord("progress",record);photoRecords[name]=record;await render();}catch(error){alert(error?.message||"The photo could not be saved.");input.disabled=false;input.value="";}}));
  root.querySelectorAll("[data-movement-photo-reset]").forEach(button=>button.addEventListener("click",async()=>{const name=button.dataset.movementPhotoReset;if(!confirm("Remove your demonstration photo for "+name+"?"))return;const record=photoRecords[name];if(record)await deleteRecord("progress",record.id);delete photoRecords[name];await render();}));
  root.querySelectorAll("[data-movement-video]").forEach(input=>input.addEventListener("change",async()=>{const file=input.files?.[0];if(!file)return;input.disabled=true;try{const name=input.dataset.movementVideo,dataUrl=await readMovementVideo(file),record={id:videoId(kind,name),kind:"movement-reference-video",trainingStyle:kind,movementName:name,dataUrl,updatedAt:new Date().toISOString()};await putRecord("progress",record);videoRecords[name]=record;await render();}catch(error){alert(error?.message||"The video could not be saved.");input.disabled=false;input.value="";}}));
  root.querySelectorAll("[data-movement-video-reset]").forEach(button=>button.addEventListener("click",async()=>{const name=button.dataset.movementVideoReset;if(!confirm("Remove the looping video for "+name+"?"))return;const record=videoRecords[name];if(record)await deleteRecord("progress",record.id);delete videoRecords[name];await render();}));
 };
 const begin=i=>{
  routineIndex=i;routine=data.routines[i];index=0;started=Date.now();pausedTotal=0;pauseStarted=0;remainingByIndex=routine[3].map(name=>(data.moves.find(m=>m[0]===name)?.[2]||1)*60);completedMoves=new Set();skippedMoves=new Set();
  visibilityHandler=()=>{
   if(document.hidden){
    if(running)void pauseTimer();
    else if(!pauseStarted)pauseStarted=Date.now();
    void persistMovementSafely();
   }else if(pauseStarted){
    pausedTotal+=Date.now()-pauseStarted;pauseStarted=0;void persistMovementSafely();updateTimerUi();
   }
  };
  screenChangeHandler=event=>{if(routine&&event.detail?.screen!==kind){if(running)void pauseTimer();else if(!pauseStarted)pauseStarted=Date.now();void persistMovementSafely();}};
  pageHideHandler=()=>{if(!routine)return;if(running)void pauseTimer().then(()=>persistMovementSafely());else{if(!pauseStarted)pauseStarted=Date.now();void persistMovementSafely();}};
  document.addEventListener("visibilitychange",visibilityHandler);
  window.addEventListener("pagehide",pageHideHandler);
  window.addEventListener("optimum-form-screen-change",screenChangeHandler);
  showStep();void persistMovementSafely();
 };
 const showStep=()=>{
  const names=routine[3],move=currentMove(),seconds=remainingByIndex[index]??move[2]*60;
  root.innerHTML='<section class="movement-session movement-panel"><p class="eyebrow">GUIDED '+data.title.toUpperCase()+' · '+(index+1)+' OF '+names.length+'</p><h3>'+esc(routine[0])+'</h3><div class="movement-session-progress"><span style="width:'+Math.round((index+1)/names.length*100)+'%"></span></div><h2>'+esc(move[0])+'</h2><div class="movement-clock" id="movement-clock" aria-live="off">'+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,"0")+'</div><p class="muted small-copy">'+move[2]+' minute guide · Timer is optional; move at a comfortable pace.</p><p>'+esc(move[3])+'</p><p class="muted"><strong>Adaptation:</strong> '+esc(move[4])+'</p><p class="muted small-copy">Breathe normally. Stop if you feel pain, dizziness or unusual discomfort.</p><p class="movement-timer-status muted small-copy" id="movement-timer-status">Timer paused. You can start it when ready.</p><button class="button secondary" id="movement-timer-toggle">'+(seconds===move[2]*60?"Start timer":seconds===0?"Restart timer":"Resume timer")+'</button><div class="movement-session-actions"><button class="button secondary" id="movement-prev" '+(index===0?'disabled':'')+'>Previous</button><button class="button primary" id="movement-next">'+(index===names.length-1?'Complete programme':'Complete movement')+'</button></div><button class="text-button" id="movement-skip">Skip this movement</button><button class="text-button" id="movement-cancel">End session without saving</button></section>';
  root.querySelector("#movement-timer-toggle").addEventListener("click",()=>{if(running)void pauseTimer();else void startTimer();});
  root.querySelector("#movement-prev").addEventListener("click",async()=>{if(index>0){await pauseTimer();index--;showStep();}});
  root.querySelector("#movement-next").addEventListener("click",()=>void completeCurrent());
  root.querySelector("#movement-skip").addEventListener("click",()=>void skipCurrent());
  root.querySelector("#movement-cancel").addEventListener("click",()=>void cancel());
  void persistMovementSafely();
 };
 const completeCurrent=async()=>{
  if(!routine)return;
  completedMoves.add(routine[3][index]);await stopTimer();
  if(index<routine[3].length-1){index++;showStep();}else await finish();
 };
 const skipCurrent=async()=>{
  if(!routine)return;
  skippedMoves.add(routine[3][index]);await stopTimer();
  if(index<routine[3].length-1){index++;showStep();}else await finish();
 };
 const cancel=async()=>{
  await stopTimer();removeSessionListeners();await deleteRecord("workouts",activeMovementId);routine=null;await render();
 };
 const finish=async()=>{
  if(!routine)return;
  await stopTimer();removeSessionListeners();
  if(!completedMoves.size){await deleteRecord("workouts",activeMovementId);routine=null;await render();const note=document.createElement("p");note.className="inline-notice";note.textContent="No completed movements were saved. You can start another programme whenever you are ready.";root.querySelector(".movement-centre")?.prepend(note);return;}
  const pausedNow=pauseStarted?Date.now()-pauseStarted:0;
  const minutes=Math.max(1,Math.round((Date.now()-started-pausedTotal-pausedNow)/60000));
  if(!pendingCompletionRecord)pendingCompletionRecord={id:"movement-"+uid(),kind:"session",trainingStyle:kind,title:routine[0],completedAt:new Date().toISOString(),durationMinutes:minutes,totalSets:0,entries:routine[3].map(name=>({exerciseId:name,exerciseName:name,sets:[],status:completedMoves.has(name)?"completed":skippedMoves.has(name)?"skipped":"not-completed"})),completedExercises:[...completedMoves],skippedExercises:[...skippedMoves],notes:"Completed guided "+kind+" programme."};
  const record=pendingCompletionRecord;
  try{
   await putRecord("workouts",record);
   await deleteRecord("workouts",activeMovementId);
   pendingCompletionRecord=null;clearMovementSaveWarning();routine=null;await render();
   const notice=document.createElement("p");notice.className="inline-notice";notice.textContent="Programme completed and saved to your local training history and My Progress.";root.querySelector(".movement-centre")?.prepend(notice);
  }catch(error){
   console.error("Movement programme completion save:",error);
   showMovementSaveWarning("Your programme is complete, but its history could not be saved yet. Your previous checkpoint remains available. Check device storage, then retry.",()=>void finish());
  }
 };
 const interrupted=await getRecord("workouts",activeMovementId);
 if(interrupted?.kind==="active-session"&&interrupted.trainingStyle===kind){
  if(confirm("An unfinished "+data.title.toLowerCase()+" programme was saved on this device. Would you like to resume where you paused?")){
   const savedIndex=Number(interrupted.routineIndex),savedRoutine=data.routines[savedIndex];
   if(savedRoutine&&Array.isArray(interrupted.remainingByIndex)&&interrupted.remainingByIndex.length===savedRoutine[3].length){
    routineIndex=savedIndex;routine=savedRoutine;index=Math.min(savedRoutine[3].length-1,Math.max(0,Number(interrupted.movementIndex)||0));
    started=Number.isFinite(new Date(interrupted.startedAt).getTime())?new Date(interrupted.startedAt).getTime():Date.now();
    pausedTotal=Math.max(0,Number(interrupted.pausedTotal)||0);pauseStarted=Date.now();
    remainingByIndex=savedRoutine[3].map((name,i)=>{const maximum=(data.moves.find(m=>m[0]===name)?.[2]||1)*60;const value=Number(interrupted.remainingByIndex[i]);return Number.isFinite(value)?Math.max(0,Math.min(maximum,value)):maximum;});
    completedMoves=new Set((Array.isArray(interrupted.completedMoves)?interrupted.completedMoves:[]).filter(name=>savedRoutine[3].includes(name)));
    skippedMoves=new Set((Array.isArray(interrupted.skippedMoves)?interrupted.skippedMoves:[]).filter(name=>savedRoutine[3].includes(name)));
    showStep();
   }else{await deleteRecord("workouts",activeMovementId);}
  }else{await deleteRecord("workouts",activeMovementId);}
 }
 if(!routine)await render();
}
