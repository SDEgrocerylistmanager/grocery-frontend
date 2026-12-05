import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml } from '../js/ui.js';

test('escapeHtml neutralizes markup in user text', () => {
    assert.equal(
        escapeHtml('<img src=x onerror="alert(1)">'),
        '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;',
    );
    assert.equal(escapeHtml("Tom & Jerry's"), 'Tom &amp; Jerry&#39;s');
});

test('escapeHtml turns null and numbers into text', () => {
    assert.equal(escapeHtml(null), '');
    assert.equal(escapeHtml(2.5), '2.5');
});
