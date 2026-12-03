import { linkGutToFood, repeatSuspects } from "./insights";

const fuel = [
  { atMin: 30, label: "Gel" },
  { atMin: 70, label: "Potatoes" },
  { atMin: 120, label: "Gel" },
];

describe("linkGutToFood", () => {
  it("links each symptom to the most recent food within the window", () => {
    const links = linkGutToFood(fuel, [{ atMin: 82, label: "Nausea", severity: 3 }]);
    expect(links[0].food?.label).toBe("Potatoes");
    expect(links[0].minutesAfter).toBe(12);
  });

  it("returns no food when nothing was eaten within the window", () => {
    const links = linkGutToFood(fuel, [{ atMin: 200, label: "Cramps", severity: 2 }]);
    expect(links[0].food).toBeNull();
  });

  it("ignores food eaten after the symptom", () => {
    const links = linkGutToFood(fuel, [{ atMin: 25, label: "Bloating", severity: 2 }]);
    expect(links[0].food).toBeNull();
  });

  it("sorts symptoms by time", () => {
    const links = linkGutToFood(fuel, [
      { atMin: 130, label: "B", severity: 2 },
      { atMin: 40, label: "A", severity: 2 },
    ]);
    expect(links.map((l) => l.gut.label)).toEqual(["A", "B"]);
  });
});

describe("repeatSuspects", () => {
  it("lists foods that preceded two or more symptoms", () => {
    const links = linkGutToFood(fuel, [
      { atMin: 40, label: "Nausea", severity: 3 },
      { atMin: 80, label: "Nausea", severity: 2 },
      { atMin: 125, label: "Cramps", severity: 4 },
    ]);
    expect(repeatSuspects(links)).toEqual([{ label: "Gel", count: 2 }]);
  });
});
