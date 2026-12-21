const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rankRecommendations } = require('../src/recommendation-ranking');

const row = (id, addressed, extra = {}) => ({ id, addressed, kind: 'external',
  cost: 'free', rank: addressed.length / 3, eligibility: { status: 'eligible' }, ...extra });

test('complementary options precede redundant ones without dropping alternatives', () => {
  const rows = [row('A', ['x', 'y']), row('B', ['x', 'y']), row('C', ['z'])];
  assert.deepEqual(rankRecommendations(rows).map(r => r.id), ['A', 'C', 'B']);
  assert.deepEqual(rows.map(r => r.id), ['A', 'B', 'C']);
});

test('preserves course and free-resource priority and puts blocked options last in their tier', () => {
  const rows = [row('paid', ['x', 'y'], { cost: 'audit' }),
    row('blocked', ['x', 'y'], { eligibility: { status: 'ineligible' } }),
    row('free', ['x']), row('usm', [], { kind: 'course' })];
  assert.deepEqual(rankRecommendations(rows).map(r => r.id), ['usm', 'free', 'blocked', 'paid']);
});

test('blocked options do not consume coverage and ties prefer a different provider', () => {
  const rows = [row('A', ['x'], { provider: 'one' }), row('B', ['y'], { provider: 'one' }),
    row('C', ['y'], { provider: 'two' }), row('D', ['z'], { eligibility: { status: 'ineligible' } })];
  assert.deepEqual(rankRecommendations(rows).map(r => r.id), ['A', 'C', 'B', 'D']);
});
