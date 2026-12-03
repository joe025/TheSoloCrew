import { parseVoiceCommand, matchFood } from "./commands";
import type { Food } from "../../types/models";

function food(id: string, name: string): Food {
  return {
    id,
    name,
    isCustom: false,
    servingDescription: "1",
    perServing: { carbsG: 20, sodiumMg: 100, kcal: 100, caffeineMg: 0 },
    totalServingsAvailable: 5,
  };
}

const foods = [food("f1", "Energy Gel"), food("f2", "Salted Potatoes"), food("f3", "Orange Slices")];

describe("parseVoiceCommand", () => {
  it.each([
    ["log it", "log_next"],
    ["Ate it.", "log_next"],
    ["skip", "skip_next"],
    ["not now", "skip_next"],
    ["How am I doing?", "status"],
    ["status", "status"],
    ["what's next", "next"],
    ["help", "help"],
    ["banana phone", "unknown"],
    ["", "unknown"],
  ])("%s → %s", (transcript, kind) => {
    expect(parseVoiceCommand(transcript, foods).kind).toBe(kind);
  });

  it("logs a named food", () => {
    expect(parseVoiceCommand("I ate a gel", foods)).toEqual({ kind: "log_food", foodId: "f1", foodName: "Energy Gel" });
  });

  it("matches plurals and partial names", () => {
    expect(parseVoiceCommand("had some potatoes", foods)).toMatchObject({ foodId: "f2" });
    expect(parseVoiceCommand("ate an orange slice", foods)).toMatchObject({ foodId: "f3" });
  });

  it("falls back to the next planned food when the food isn't recognized", () => {
    expect(parseVoiceCommand("ate a sandwich", foods).kind).toBe("log_next");
  });
});

describe("matchFood", () => {
  it("returns null when only filler words are spoken", () => {
    expect(matchFood("ate it", foods)).toBeNull();
  });
});

describe("gut symptoms", () => {
  it.each([
    ["nausea 3", "nausea", 3],
    ["I feel sick", "nausea", 3],
    ["really bad cramps", "cramps", 5],
    ["mild bloating", "bloating", 2],
    ["I can't eat anything", "difficulty_eating", 3],
    ["side stitch, four", "cramps", 4],
    ["bloated 5", "bloating", 5],
  ])("%s → %s %i", (transcript, symptom, severity) => {
    expect(parseVoiceCommand(transcript, foods)).toEqual({ kind: "log_gut", symptom, severity });
  });

  it("does not treat 'can't eat' as logging food", () => {
    expect(parseVoiceCommand("can't eat", foods).kind).toBe("log_gut");
  });
});
