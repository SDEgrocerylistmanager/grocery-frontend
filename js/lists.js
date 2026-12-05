import { Api } from './api.js';
import { askTelegramLink } from './telegramLink.js';
import { escapeHtml, showAlert, spinner, withErrors } from './ui.js';

// The pattern used by every page:
//   1. the data lives in a variable (state)
//   2. render() redraws the page from the state, from scratch
//   3. one click/submit listener on the container reads data-action
//      and calls the API, then updates the state and calls render() again
// Never change the DOM in bits: change the state, then render().

// ---------------------------------------------------------------- all lists

export async function renderListsPage(app, isCurrent) {
    let lists = [];

    function render() {
        const rows = lists.map((list) => `
            <a href="#/lists/${list.id}"
               class="list-group-item list-group-item-action d-flex justify-content-between align-items-center">
                <span class="fw-semibold">${escapeHtml(list.list_name)}</span>
                <small class="text-body-secondary">${formatDate(list.last_ts)}</small>
            </a>`).join('');

        app.innerHTML = `
            <h1 class="h3 mb-3">My lists</h1>
            <form data-action="create" class="input-group mb-4">
                <input name="name" class="form-control" placeholder="New list, e.g. Weekly groceries"
                       maxlength="200" required>
                <button class="btn btn-success">Create</button>
            </form>
            ${lists.length
                ? `<div class="list-group">${rows}</div>`
                : '<p class="text-body-secondary">No lists yet: create the first one above.</p>'}`;
    }

    app.onsubmit = async (event) => {
        event.preventDefault();
        if (event.target.dataset.action !== 'create') return;
        const name = new FormData(event.target).get('name').trim();
        if (!name) return;
        const created = await withErrors(() => Api.createList(name));
        if (created) location.hash = `#/lists/${created.data.id}`;
    };

    app.innerHTML = spinner();
    const result = await withErrors(() => Api.lists());
    if (!result || !isCurrent()) return;
    lists = result.data;
    render();
}

// ------------------------------------------------------------- one list

let departmentsCache = null;

async function loadDepartments() {
    departmentsCache ??= (await Api.departments()).data;
    return departmentsCache;
}

export async function renderListPage(app, listId, isCurrent) {
    let list = null;         // { id, list_name, items: [...] }
    let departments = [];

    function categoryOptions(selected) {
        const none = `<option value="" ${selected ? '' : 'selected'}>No category</option>`;
        return none + departments.map((d) =>
            `<option ${d === selected ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('');
    }

    function itemRow(item) {
        return `
            <li class="list-group-item d-flex flex-wrap gap-2 align-items-center" data-item-id="${item.id}">
                <span class="flex-grow-1">${escapeHtml(item.item_name)}</span>
                <input type="number" min="0" step="any" class="form-control form-control-sm quantity-input"
                       data-action="quantity" value="${escapeHtml(item.quantity)}" aria-label="Quantity">
                <select class="form-select form-select-sm category-select" data-action="category"
                        aria-label="Department">${categoryOptions(item.category)}</select>
                <button class="btn btn-sm btn-outline-danger" data-action="delete-item"
                        aria-label="Delete ${escapeHtml(item.item_name)}">&times;</button>
            </li>`;
    }

    function render() {
        app.innerHTML = `
            <a href="#/" class="btn btn-link px-0 mb-2">&larr; All lists</a>
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <h1 class="h3 mb-0">${escapeHtml(list.list_name)}</h1>
                <div class="d-flex flex-wrap gap-2">
                    <button class="btn btn-outline-secondary btn-sm" data-action="rename">Rename</button>
                    <button class="btn btn-outline-danger btn-sm" data-action="delete-list">Delete</button>
                </div>
            </div>

            <form data-action="add-item" class="row g-2 mb-3">
                <div class="col-12 col-sm">
                    <input name="item_name" class="form-control"
                           placeholder="Add items, e.g. Milk, Eggs, Bread"
                           aria-label="Items to add, separated by commas" maxlength="4000" required>
                </div>
                <div class="col-6 col-sm-auto">
                    <input name="quantity" type="number" min="0" step="any" value="1"
                           class="form-control quantity-input" aria-label="Quantity">
                </div>
                <div class="col-6 col-sm-auto">
                    <button class="btn btn-success w-100">Add</button>
                </div>
            </form>

            ${list.items.length
                ? `<ul class="list-group mb-3">${list.items.map(itemRow).join('')}</ul>`
                : '<p class="text-body-secondary">This list is empty.</p>'}

            <div class="d-flex flex-wrap gap-2">
                <button class="btn btn-primary" data-action="categorize">Categorize items</button>
                <button class="btn btn-info" data-action="share">Share on Telegram</button>
            </div>`;
    }

    // 409 = Telegram not linked yet: ask for the chat id, then try once more
    async function share(retry = true) {
        try {
            const result = await Api.shareTelegram(list.id);
            showAlert(`Sent to Telegram: ${result.data.total_items} item(s).`, 'success');
        } catch (error) {
            if (error.status !== 409 || !retry) {
                showAlert(error.message);
                return;
            }
            const linked = await askTelegramLink({ submitLabel: 'Link and share' });
            if (linked && isCurrent()) await share(false);
        }
    }

    function replaceItem(updated) {
        list.items = list.items.map((item) => (item.id === updated.id ? updated : item));
    }

    // Clicks on buttons
    app.onclick = async (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const itemId = Number(button.closest('[data-item-id]')?.dataset.itemId);

        switch (button.dataset.action) {
        case 'delete-item':
            if (await withErrors(() => Api.deleteItem(list.id, itemId)) === null) {
                list.items = list.items.filter((item) => item.id !== itemId);
                render();
            }
            break;
        case 'rename': {
            const name = prompt('New name of the list', list.list_name)?.trim();
            if (!name) return;
            const result = await withErrors(() => Api.renameList(list.id, name));
            if (result) {
                list.list_name = result.data.list_name;
                render();
            }
            break;
        }
        case 'delete-list':
            if (!confirm(`Delete "${list.list_name}" and all its items?`)) return;
            if (await withErrors(() => Api.deleteList(list.id)) === null) location.hash = '#/';
            break;
        case 'categorize': {
            const result = await withErrors(() => Api.categorize(list.id));
            if (!result) return;
            list.items = result.data.items;
            render();
            const { categorized, failed } = result.data.summary;
            showAlert(`${categorized} item(s) categorized`
                + (failed.length ? `, ${failed.length} failed: try again.` : '.'),
                failed.length ? 'warning' : 'success');
            break;
        }
        case 'share':
            await share();
            break;
        default:
        }
    };

    // Quantity and category: saved as soon as they change
    app.onchange = async (event) => {
        const field = event.target;
        const itemId = Number(field.closest('[data-item-id]')?.dataset.itemId);
        if (!itemId) return;
        let patch;
        if (field.dataset.action === 'quantity') {
            const quantity = Number(field.value);
            if (field.value === '' || Number.isNaN(quantity) || quantity < 0) {
                showAlert('The quantity must be a number, 0 or more.');
                render();
                return;
            }
            patch = { quantity };
        } else if (field.dataset.action === 'category') {
            patch = { category: field.value || null };
        } else {
            return;
        }
        const result = await withErrors(() => Api.updateItem(list.id, itemId, patch));
        if (result) replaceItem(result.data);
        render(); // on error this puts back the saved value
    };

    // Add item form: "Milk, Eggs, Bread" adds three items
    app.onsubmit = async (event) => {
        event.preventDefault();
        if (event.target.dataset.action !== 'add-item') return;
        const form = new FormData(event.target);
        const names = splitItemNames(form.get('item_name'));
        if (names.length === 0) return;
        const quantity = Number(form.get('quantity') || 1);

        // One at a time, in order: the backend merges duplicates, and
        // parallel requests for the same name could race
        const failed = [];
        let lastError = null;
        for (const name of names) {
            try {
                const result = await Api.addItem(list.id, { item_name: name, quantity });
                if (list.items.some((item) => item.id === result.data.id)) replaceItem(result.data);
                else list.items.push(result.data);
            } catch (error) {
                if (error.status === 401) return; // logged out: main.js shows the login
                failed.push(name);
                lastError = error;
            }
        }
        if (!isCurrent()) return;
        render();
        if (failed.length) {
            showAlert(`Not added: ${failed.join(', ')}. ${lastError.message}`);
            app.querySelector('input[name="item_name"]').value = failed.join(', ');
        }
        app.querySelector('input[name="item_name"]').focus();
    };

    app.innerHTML = spinner();
    const loaded = await withErrors(async () => {
        const [listResult, depts] = await Promise.all([Api.getList(listId), loadDepartments()]);
        return { list: listResult.data, departments: depts };
    });
    if (!loaded || !isCurrent()) return;
    ({ list, departments } = loaded);
    render();
}

// "Milk, eggs;bread\nmilk" -> ["Milk", "eggs", "bread"]: split on commas,
// semicolons and new lines, drop empty names and repeats (case ignored).
export function splitItemNames(text) {
    const seen = new Set();
    const names = [];
    for (const raw of String(text ?? '').split(/[,;\n]+/)) {
        const name = raw.trim().replace(/\s+/g, ' ');
        const key = name.toLowerCase();
        if (name && !seen.has(key)) {
            seen.add(key);
            names.push(name);
        }
    }
    return names;
}

function formatDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
