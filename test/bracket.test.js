import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePicks, scoreBracket } from '../lib/bracket.js';

const complete = {
  fr1: 'indiana', fr2: 'texas', fr3: 'tennessee', fr4: 'miami',
  qf1: 'georgia', qf2: 'texas', qf3: 'notre-dame', qf4: 'utah',
  sf1: 'georgia', sf2: 'utah', final: 'georgia',
};

test('valid complete bracket passes', () => {
  assert.equal(validatePicks(complete), null);
});

test('impossible later pick is rejected', () => {
  assert.match(validatePicks({ ...complete, qf1: 'texas' }), /cannot reach/);
});

test('scoring uses escalating points', () => {
  assert.deepEqual(
    scoreBracket(complete, { fr1: 'indiana', qf1: 'georgia', sf1: 'texas', final: 'georgia' }),
    { score: 11, correct: 3, decided: 4 },
  );
});
