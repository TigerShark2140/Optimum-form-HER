import test from "node:test";
import assert from "node:assert/strict";
import { matchOwnGymExercise } from "../src/modules/own-gym-guides.js";

const exercises=[
 {name:"Bodyweight Squat",aliases:[],media:{gifs:{female:"gifs/female/squat.gif",male:"gifs/male/squat.gif"}}},
 {name:"Band Row",aliases:["Resistance Band Row"],media:{gifs:{female:"gifs/female/row.gif",male:"gifs/male/row.gif"}}},
 {name:"Cat-Cow Stretch",aliases:["Cat Cow"],media:{gifs:{female:"gifs/female/cat-cow.gif",male:"gifs/male/cat-cow.gif"}}},
 {name:"Wide-Grip Pull Up",aliases:[],media:{gifs:{female:"gifs/female/wide-pull.gif",male:"gifs/male/wide-pull.gif"}}},
 {name:"Bench Dip (Knees Bent)",aliases:[],media:{gifs:{female:"gifs/female/bench-dip.gif",male:"gifs/male/bench-dip.gif"}}},
 {name:"Crunch Floor",aliases:[],media:{gifs:{female:"gifs/female/crunch.gif",male:"gifs/male/crunch.gif"}}},
 {name:"Lying Hamstring Walkout",aliases:[],media:{gifs:{female:"gifs/female/hamstring-walkout.gif",male:"gifs/male/hamstring-walkout.gif"}}},
 {name:"Bodyweight Standing Calf Raise",aliases:[],media:{gifs:{female:"gifs/female/calf-raise.gif",male:"gifs/male/calf-raise.gif"}}},
 {name:"Chin Up",aliases:[],media:{gifs:{female:"gifs/female/chin.gif",male:"gifs/male/chin.gif"}}}
];

test("workout movement aliases resolve to available animated guides",()=>{
 assert.equal(matchOwnGymExercise(exercises,"Bodyweight squat")?.name,"Bodyweight Squat");
 assert.equal(matchOwnGymExercise(exercises,"Resistance-band row")?.name,"Band Row");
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
