import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botUrl } from '../js/telegramLink.js';

test('botUrl builds the t.me link from the bot username', () => {
    assert.equal(botUrl('grocery_list_bot'), 'https://t.me/grocery_list_bot');
    assert.equal(botUrl('@grocery_list_bot'), 'https://t.me/grocery_list_bot');
});

test('botUrl gives no link without a valid username', () => {
    assert.equal(botUrl(''), null);
    assert.equal(botUrl(undefined), null);
    assert.equal(botUrl('bad/name"'), null);
});
