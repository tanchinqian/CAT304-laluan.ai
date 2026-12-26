const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rankRecommendations, limitExternal } = require('../src/recommendation-ranking');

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

const scored = (id, scores, extra = {}) => row(id, Object.keys(scores), {
  matches: Object.entries(scores).map(([skillId, score]) => ({ skillId, score })), ...extra });
const ids = rows => rows.map(r => r.id);

test('keeps the two strongest external options per skill, free ones first', () => {
  const rows = [scored('A', { x: 0.6 }), scored('B', { x: 0.9 }), scored('C', { x: 0.8 }),
    scored('paid', { x: 1 }, { cost: 'audit' }), row('usm', ['x'], { kind: 'course' })];
  assert.deepEqual(ids(limitExternal(rows)), ['B', 'C', 'usm']);
});

test('saved external choices stay and count towards the limit', () => {
  const rows = [scored('A', { x: 0.6 }), scored('B', { x: 0.9 }), scored('C', { x: 0.8 })];
  assert.deepEqual(ids(limitExternal(rows, ['A'])), ['A', 'B']);
  assert.deepEqual(ids(limitExternal(rows, ['A', 'B', 'C'])), ['A', 'B', 'C']);
});

test('one option covering several skills counts for each of them', () => {
  const rows = [scored('both', { x: 1, y: 1 }), scored('x2', { x: 0.9 }), scored('x3', { x: 0.8 }),
    scored('y2', { y: 0.9 })];
  assert.deepEqual(ids(limitExternal(rows)), ['both', 'x2', 'y2']);
});
