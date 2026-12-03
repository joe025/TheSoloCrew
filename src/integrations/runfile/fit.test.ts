import { deflateRawSync } from "zlib";
import { Encoder, Profile } from "@garmin/fitsdk";
import { readRunFile, parseFit, labelWatchFuel } from "./fit";

const START = new Date("2026-11-28T13:00:00Z");
const at = (sec: number) => new Date(START.getTime() + sec * 1000);

/** A one-hour run written the way the SoloCrew watch app writes it. */
function soloCrewFit(): Uint8Array {
  const devId = { developerDataIndex: 0, applicationId: Array(16).fill(1) };
  const kcalField = { developerDataIndex: 0, fieldDefinitionNumber: 0, fitBaseTypeId: 132, fieldName: "kcal_eaten", units: "kcal" };
  const gutField = { developerDataIndex: 0, fieldDefinitionNumber: 1, fitBaseTypeId: 2, fieldName: "gut_symptom" };
  const encoder = new Encoder({
    fieldDescriptions: {
      0: { developerDataIdMesg: devId, fieldDescriptionMesg: kcalField },
      1: { developerDataIdMesg: devId, fieldDescriptionMesg: gutField },
    },
  });
  // The SDK's types for onMesg are narrower than what it accepts at runtime.
  const write = (mesgNum: number, mesg: object) => encoder.onMesg(mesgNum as never, mesg as never);
  write(Profile.MesgNum.FILE_ID, { manufacturer: "development", product: 1, timeCreated: START, type: "activity" });
  write(Profile.MesgNum.DEVELOPER_DATA_ID, devId);
  write(Profile.MesgNum.FIELD_DESCRIPTION, kcalField);
  write(Profile.MesgNum.FIELD_DESCRIPTION, gutField);

  for (let sec = 0; sec <= 3600; sec += 60) {
    const eaten = sec >= 1800 ? 300 : sec >= 1200 ? 200 : 0; // 2 Gel at 20 min, Banana(100) at 30 min
    const gut = sec === 2400 ? 34 : 0; // cramps, severity 4, at 40 min
    write(Profile.MesgNum.RECORD, {
      timestamp: at(sec),
      heartRate: 140 + Math.round(sec / 360),
      distance: (sec / 3600) * 10000,
      developerFields: { 0: eaten, 1: gut },
    });
  }
  write(Profile.MesgNum.SESSION, {
    timestamp: at(3600),
    startTime: START,
    totalElapsedTime: 3600,
    totalTimerTime: 3500,
    totalDistance: 10000,
    totalCalories: 700,
    avgHeartRate: 145,
    maxHeartRate: 150,
    sport: "running",
  });
  return encoder.close();
}

/** Wraps bytes in a one-file zip, like Garmin Connect's "Export Original". */
function zip(name: string, data: Uint8Array): Uint8Array {
  const deflated = deflateRawSync(Buffer.from(data));
  const nameBytes = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8); // deflate
  local.writeUInt32LE(deflated.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBytes.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(deflated.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(nameBytes.length, 28);
  central.writeUInt32LE(0, 42); // local header offset
  const cdOffset = local.length + nameBytes.length + deflated.length;
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(central.length + nameBytes.length, 12);
  eocd.writeUInt32LE(cdOffset, 16);
  return new Uint8Array(Buffer.concat([local, nameBytes, deflated, central, nameBytes, eocd]));
}

describe("parseFit", () => {
  const run = parseFit(soloCrewFit());

  it("reads the session totals", () => {
    expect(run.activity.startDate).toBe(START.toISOString());
    expect(run.activity.elapsedTime).toBe(3600);
    expect(run.activity.distance).toBe(10000);
    expect(run.activity.calories).toBe(700);
    expect(run.activity.averageHeartrate).toBe(145);
  });

  it("reads time, heart rate and distance streams", () => {
    expect(run.streams.time).toHaveLength(61);
    expect(run.streams.time![60]).toBe(3600);
    expect(run.streams.heartrate![0]).toBe(140);
    expect(run.streams.distance![30]).toBeCloseTo(5000);
  });

  it("turns the watch's calories-eaten total into fuel events", () => {
    expect(run.fromSoloCrew).toBe(true);
    expect(run.watchFuel.map((f) => [f.atMin, f.kcal])).toEqual([
      [20, 200],
      [30, 100],
    ]);
  });

  it("decodes gut symptoms", () => {
    expect(run.watchGut).toEqual([{ atMin: 40, severity: 4, label: "cramps" }]);
  });
});

describe("readRunFile", () => {
  it("opens the zip from Garmin Connect's Export Original", async () => {
    const run = await readRunFile(zip("123456_ACTIVITY.fit", soloCrewFit()));
    expect(run.activity.calories).toBe(700);
    expect(run.watchFuel).toHaveLength(2);
  });

  it("rejects files that aren't run files", async () => {
    await expect(readRunFile(new TextEncoder().encode("hello, not a fit file"))).rejects.toThrow(/isn't a Garmin run file/);
  });
});

describe("labelWatchFuel", () => {
  it("names fuelings from the plan, allowing for skipped items", () => {
    const plan = [
      { label: "2 Gel", kcal: 200 },
      { label: "Bar", kcal: 250 }, // skipped on the watch
      { label: "Banana", kcal: 100 },
    ];
    const fuel = [
      { atMin: 20, kcal: 200, label: "Snack" },
      { atMin: 30, kcal: 100, label: "Snack" },
      { atMin: 50, kcal: 100, label: "Snack" }, // nothing left in the plan matches
    ];
    expect(labelWatchFuel(fuel, plan).map((f) => f.label)).toEqual(["2 Gel", "Banana", "Snack"]);
  });
});
