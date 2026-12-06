import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitItemNames, suggestFavorites } from '../js/lists.js';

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

const recent = [
    { name: 'Milk', category: 'Dairy' },
    { name: 'Greek yogurt', category: 'Dairy' },
    { name: 'Bread', category: 'Bakery' },
    { name: 'Garlic bread', category: null },
    { name: 'Bananas', category: 'Produce' },
];
const names = (products) => products.map((p) => p.name);

test('suggestFavorites leaves out what is already in the list', () => {
    const items = [{ item_name: 'milk' }, { item_name: 'Bananas' }];
    assert.deepEqual(names(suggestFavorites(recent, items, '')), ['Greek yogurt', 'Bread', 'Garlic bread']);
});

test('suggestFavorites filters by the text after the last comma', () => {
    assert.deepEqual(names(suggestFavorites(recent, [], 'Eggs, bre')), ['Bread', 'Garlic bread']);
    assert.deepEqual(names(suggestFavorites(recent, [], 'yog')), ['Greek yogurt']);
    assert.deepEqual(names(suggestFavorites(recent, [], 'xyz')), []);
});

test('suggestFavorites puts names starting with the text first', () => {
    const list = [{ name: 'Garlic bread' }, { name: 'Bread' }];
    assert.deepEqual(names(suggestFavorites(list, [], 'bread')), ['Bread', 'Garlic bread']);
});

test('suggestFavorites skips products already typed and keeps at most max', () => {
    assert.deepEqual(names(suggestFavorites(recent, [], 'bread, ')), ['Milk', 'Greek yogurt', 'Garlic bread', 'Bananas']);
    assert.equal(suggestFavorites(recent, [], '', 2).length, 2);
});
