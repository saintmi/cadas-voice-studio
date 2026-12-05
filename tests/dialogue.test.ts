import { describe, expect, it } from "vitest";
import { parseDialogue } from "../lib/dialogue";

describe("multi-speaker dialogue parser",()=>{
  it("assigns the configured voices to teacher and student in source order",()=>{
    const units=parseDialogue("Teacher: Good morning!\nStudent: Good morning, Miss!","af_heart","bf_emma","am_michael");
    expect(units).toEqual([
      {text:"Teacher: Good morning!",voice:"af_heart"},
      {text:"Student: Good morning, Miss!",voice:"af_heart"}
    ]);
  });
  it("uses explicit role voices and preserves unlabelled lines",()=>{
    const units=parseDialogue("Teacher: Welcome.\nStudent: Thank you.\nNarrator: Let's begin.\nA class begins.","af_heart","bf_emma","am_michael");
    expect(units.map(x=>x.voice)).toEqual(["bf_emma","am_michael","bf_emma","af_heart"]);
    expect(units.map(x=>x.text)).toEqual(["Welcome.","Thank you.","Let's begin.","A class begins."]);
  });
  it("recognizes Learner as a student role and splits long turns safely",()=>{
    const units=parseDialogue("Learner: " + "word ".repeat(30),"af_heart","bf_emma","am_michael",40);
    expect(units.length).toBeGreaterThan(1);
    expect(units.every(x=>x.voice==="am_michael"&&x.text.length<=40)).toBe(true);
  });
});
