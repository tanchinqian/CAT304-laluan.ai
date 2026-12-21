const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/domain');

test('profile semester is optional, validated and preserved for older clients', () => {
  const profile = { programme: 'US6481003', year: '2', careerId: '', courses: [] };
  assert.equal(D.validateProfile({ ...profile, currentSemester: '2' }).currentSemester, '2');
  assert.equal(D.validateProfile(profile, { ...profile, currentSemester: '2' }).currentSemester, '2');
  assert.equal(D.validateProfile(profile).currentSemester, undefined);
  assert.throws(() => D.validateProfile({ ...profile, currentSemester: '3' }), /Semester/);
});
