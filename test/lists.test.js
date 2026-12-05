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

test('groupByDepartment puts unsorted items first, then departments in store order', async () => {
    const { groupByDepartment } = await import('../js/lists.js');
    const items = [
        { id: 1, category: 'Dairy' }, { id: 2, category: null },
        { id: 3, category: 'Produce' }, { id: 4, category: 'Dairy' },
    ];
    const groups = groupByDepartment(items, ['Produce', 'Meat & Fish', 'Dairy']);
    assert.deepEqual(groups.map((g) => [g.department, g.items.map((i) => i.id)]),
        [[null, [2]], ['Produce', [3]], ['Dairy', [1, 4]]]);
});

test('groupByDepartment keeps a department it does not know, at the end', async () => {
    const { groupByDepartment } = await import('../js/lists.js');
    const groups = groupByDepartment([{ id: 1, category: 'Frozen' }, { id: 2, category: 'Dairy' }], ['Dairy']);
    assert.deepEqual(groups.map((g) => g.department), ['Dairy', 'Frozen']);
});

test('departmentSlug makes CSS class names', async () => {
    const { departmentSlug } = await import('../js/lists.js');
    assert.equal(departmentSlug('Meat & Fish'), 'meat-fish');
    assert.equal(departmentSlug('Produce'), 'produce');
});
