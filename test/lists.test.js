import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitItemNames } from '../js/lists.js';

test('splitItemNames splits a pasted list on commas, semicolons and new lines', () => {
    assert.deepEqual(splitItemNames('Milk, Bananas;Bread\nOrange juice'),
        ['Milk', 'Bananas', 'Bread', 'Orange juice']);
});

test('splitItemNames keeps a single name as one item', () => {
    assert.deepEqual(splitItemNames('  Peanut   butter '), ['Peanut butter']);
});

test('splitItemNames drops empty names and repeats, case ignored', () => {
    assert.deepEqual(splitItemNames('Milk,, milk , ,Eggs,'), ['Milk', 'Eggs']);
    assert.deepEqual(splitItemNames(' , ; '), []);
});
