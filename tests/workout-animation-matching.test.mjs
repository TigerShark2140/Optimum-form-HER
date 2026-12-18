import test from "node:test";
import assert from "node:assert/strict";
import { matchOwnGymExercise } from "../src/modules/own-gym-guides.js";

const exercises=[
 {name:"Bodyweight Squat",aliases:[],media:{gifs:{female:"gifs/female/squat.gif",male:"gifs/male/squat.gif"}}},
 {name:"Banded Row",aliases:[],media:{gifs:{female:"gifs/female/banded-row.gif",male:"gifs/male/banded-row.gif"}}},
 {name:"Cat-Cow Stretch",aliases:["Cat Cow"],media:{gifs:{female:"gifs/female/cat-cow.gif",male:"gifs/male/cat-cow.gif"}}},
 {name:"Wide-Grip Pull Up",aliases:[],media:{gifs:{female:"gifs/female/wide-pull.gif",male:"gifs/male/wide-pull.gif"}}},
 {name:"Bench Dip (Knees Bent)",aliases:[],media:{gifs:{female:"gifs/female/bench-dip.gif",male:"gifs/male/bench-dip.gif"}}},
 {name:"Crunch Floor",aliases:[],media:{gifs:{female:"gifs/female/crunch.gif",male:"gifs/male/crunch.gif"}}},
 {name:"Lying Hamstring Walkout",aliases:[],media:{gifs:{female:"gifs/female/hamstring-walkout.gif",male:"gifs/male/hamstring-walkout.gif"}}},
 {name:"Bodyweight Standing Calf Raise",aliases:[],media:{gifs:{female:"gifs/female/calf-raise.gif",male:"gifs/male/calf-raise.gif"}}},
 {name:"Chin Up",aliases:[],media:{gifs:{female:"gifs/female/chin.gif",male:"gifs/male/chin.gif"}}},
 {name:"Banded Row",aliases:[],media:{gifs:{female:"gifs/female/banded-row.gif",male:"gifs/male/banded-row.gif"}}},
 {name:"Split Squats",aliases:[],media:{gifs:{female:"gifs/female/split-squats.gif",male:"gifs/male/split-squats.gif"}}},
 {name:"Feet-Elevated Pike Push-up",aliases:[],media:{gifs:{female:"gifs/female/feet-elevated-pike-push-up.gif",male:"gifs/male/feet-elevated-pike-push-up.gif"}}},
 {name:"One Leg Floor Calf Raise",aliases:[],media:{gifs:{female:"gifs/female/one-leg-floor-calf-raise.gif",male:"gifs/male/one-leg-floor-calf-raise.gif"}}},
 {name:"Superman Hold",aliases:[],media:{gifs:{female:"gifs/female/superman-hold.gif",male:"gifs/male/superman-hold.gif"}}},
 {name:"Single-Leg Romanian Deadlift",aliases:[],media:{gifs:{female:"gifs/female/single-leg-romanian-deadlift.gif",male:"gifs/male/single-leg-romanian-deadlift.gif"}}},
 {name:"Seated Knee Tuck",aliases:[],media:{gifs:{female:"gifs/female/seated-knee-tuck.gif",male:"gifs/male/seated-knee-tuck.gif"}}}
];

test("workout movement aliases resolve to available animated guides",()=>{
 assert.equal(matchOwnGymExercise(exercises,"Bodyweight squat")?.name,"Bodyweight Squat");
 assert.equal(matchOwnGymExercise(exercises,"Resistance-band row")?.name,"Banded Row");
 assert.equal(matchOwnGymExercise(exercises,"Cat-cow mobility")?.name,"Cat-Cow Stretch");
 assert.equal(matchOwnGymExercise(exercises,"Wide-grip pull-up")?.name,"Wide-Grip Pull Up");
 assert.equal(matchOwnGymExercise(exercises,"Bench dip")?.name,"Bench Dip (Knees Bent)");
 assert.equal(matchOwnGymExercise(exercises,"Abdominal crunch")?.name,"Crunch Floor");
 assert.equal(matchOwnGymExercise(exercises,"Hamstring walkout")?.name,"Lying Hamstring Walkout");
 assert.equal(matchOwnGymExercise(exercises,"Standing calf raise")?.name,"Bodyweight Standing Calf Raise");
});

test("ambiguous near-matches are rejected rather than showing the wrong movement",()=>{
 assert.equal(matchOwnGymExercise(exercises,"Pull-up"),null);
});


test("verified OwnGym aliases resolve to the exact exercise animation",()=>{
 assert.equal(matchOwnGymExercise(exercises,"Resistance-band row")?.name,"Banded Row");
 assert.equal(matchOwnGymExercise(exercises,"Split squat")?.name,"Split Squats");
 assert.equal(matchOwnGymExercise(exercises,"Elevated pike push-up")?.name,"Feet-Elevated Pike Push-up");
 assert.equal(matchOwnGymExercise(exercises,"Single-leg calf raise")?.name,"One Leg Floor Calf Raise");
 assert.equal(matchOwnGymExercise(exercises,"Modified superman hold")?.name,"Superman Hold");
});

test("unsupported variations do not borrow a visually similar but incorrect guide",()=>{
 assert.equal(matchOwnGymExercise(exercises,"Diamond push-up"),null);
 assert.equal(matchOwnGymExercise(exercises,"Tuck crunch"),null);
 assert.equal(matchOwnGymExercise(exercises,"Underhand inverted row"),null);
 assert.equal(matchOwnGymExercise(exercises,"Single-leg hip hinge"),null);
});
