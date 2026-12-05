const {test} = require("node:test");
const assert = require("node:assert/strict");
const {validateTimetable} = require("../src/domain");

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
