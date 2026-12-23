const {test} = require("node:test");
const assert = require("node:assert/strict");
const {validateTimetable} = require("../src/domain");
const {normalizeCourseName, slotsOverlap} = require("../../../shared/timetable.mjs");

test("timetable keys match equivalent names without changing saved spelling", () => {
  assert.equal(normalizeCourseName("  ＣＣＡ２０１ "), "cca201");
  assert.equal(normalizeCourseName(" Operating\t  Systems "), "operating systems");
  const row = {course: "Operating Systems", group: "A", day: "Monday", start: "09:00", end: "11:00"};
  assert.equal(validateTimetable([row], "2026/27-1")[0].course, row.course);
});

test("class and study slots overlap symmetrically and ignore incomplete days", () => {
  const slot = {day: "Monday", start: "09:00", end: "11:00"};
  const next = {...slot, start: "11:00", end: "12:00"};
  assert.equal(slotsOverlap(slot, next), false);
  assert.equal(slotsOverlap(next, slot), false);
  assert.equal(slotsOverlap(slot, {...next, start: "10:59"}), true);
  assert.equal(slotsOverlap({...next, start: "10:59"}, slot), true);
  assert.equal(slotsOverlap({...slot, day: ""}, {...slot, day: ""}), false);
});

test("timetable rejects overlaps and duplicates while allowing boundaries and different days", () => {
  const row = {course: "CCA101", group: "A", day: "Monday", start: "08:00", end: "08:50"};
  for (const other of [
    row,
    {...row, start: "08:30", end: "09:00"},
    {...row, start: "07:00", end: "10:00"},
  ]) assert.throws(() => validateTimetable([row, other], "2026/27-1"), /overlap/);
  assert.equal(validateTimetable([row, {...row, start:"08:50", end:"09:50"}], "2026/27-1").length, 2);
  assert.equal(validateTimetable([row, {...row, day:"Tuesday"}], "2026/27-1").length, 2);
});
