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
            <li>
                <a href="#/lists/${list.id}" class="list-link">
                    <span class="list-link-name">${escapeHtml(list.list_name)}</span>
                    <span class="list-link-date">${list.last_ts ? `Last item ${formatDate(list.last_ts)}` : 'Empty'}</span>
                </a>
            </li>`).join('');

        app.innerHTML = `
            <h1 class="page-title">My lists</h1>
            <form data-action="create" class="add-bar">
                <label class="visually-hidden" for="new-list-name">Name of the new list</label>
                <input id="new-list-name" name="name" class="form-control"
                       placeholder="New list, e.g. Weekly groceries" maxlength="200" required>
                <button class="btn btn-sign">Create list</button>
            </form>
            ${lists.length
                ? `<ul class="list-index">${rows}</ul>`
                : '<p class="empty-note">No lists yet. Give your first one a name above.</p>'}`;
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

    // Items that "Categorize" has just sorted: they get a short arrival
    // animation in their department (presentation only)
    let justSorted = new Set();

    function itemRow(item) {
        const name = escapeHtml(item.item_name);
        return `
            <li class="item${justSorted.has(item.id) ? ' item-arrived' : ''}" data-item-id="${item.id}">
                <span class="item-name">${name}</span>
                <span class="qty-tag">
                    <input type="number" min="0" step="any" inputmode="decimal" class="qty-input"
                           data-action="quantity" value="${escapeHtml(item.quantity)}"
                           aria-label="Quantity of ${name}">
                </span>
                <select class="form-select form-select-sm item-dept" data-action="category"
                        aria-label="Department of ${name}">${categoryOptions(item.category)}</select>
                <button class="btn-remove" data-action="delete-item" aria-label="Remove ${name}"
                        title="Remove">&times;</button>
            </li>`;
    }

    // One "aisle" per department, in the store order of the categorizer;
    // the items with no department yet come first, with the Categorize button
    function aisles() {
        const groups = groupByDepartment(list.items, departments);
        return groups.map((group) => {
            const unsorted = group.department === null;
            const heading = unsorted
                ? `<h2 class="aisle-sign">
                       <span>Not sorted yet</span><span class="aisle-count">${group.items.length}</span>
                   </h2>
                   <button class="btn btn-quiet btn-sm" data-action="categorize">Sort into departments</button>`
                : `<h2 class="aisle-sign">
                       <span>${escapeHtml(group.department)}</span>
                       <span class="aisle-count">${group.items.length}</span>
                   </h2>`;
            return `
                <section class="aisle ${unsorted ? 'aisle-unsorted' : `dept-${departmentSlug(group.department)}`}"
                         aria-label="${unsorted ? 'Not sorted yet' : escapeHtml(group.department)}">
                    <div class="aisle-head">${heading}</div>
                    <ul class="aisle-items">${group.items.map(itemRow).join('')}</ul>
                </section>`;
        }).join('');
    }

    function render() {
        app.innerHTML = `
            <a href="#/" class="back-link">All lists</a>
            <div class="list-head">
                <h1 class="page-title">${escapeHtml(list.list_name)}</h1>
                <div class="list-tools">
                    <button class="btn btn-quiet btn-sm" data-action="rename">Rename</button>
                    <button class="btn btn-quiet btn-quiet-danger btn-sm" data-action="delete-list">Delete list</button>
                </div>
            </div>

            <form data-action="add-item" class="add-bar">
                <label class="visually-hidden" for="new-items">Items to add, separated by commas</label>
                <input id="new-items" name="item_name" class="form-control"
                       placeholder="Add items, e.g. Milk, Eggs, Bread" maxlength="4000" required>
                <label class="visually-hidden" for="new-qty">Quantity</label>
                <span class="qty-tag qty-tag-lg">
                    <input id="new-qty" name="quantity" type="number" min="0" step="any" value="1"
                           inputmode="decimal" class="qty-input">
                </span>
                <button class="btn btn-sign">Add</button>
            </form>

            ${list.items.length
                ? `<div class="aisles">${aisles()}</div>
                   <div class="list-footer">
                       <button class="btn btn-sign" data-action="share">Share on Telegram</button>
                   </div>`
                : '<p class="empty-note">This list is empty. Add what you need above: separate several items with commas.</p>'}`;
        justSorted = new Set();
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
            const unsortedBefore = new Set(list.items.filter((i) => !i.category).map((i) => i.id));
            list.items = result.data.items;
            justSorted = new Set(list.items.filter((i) => i.category && unsortedBefore.has(i.id)).map((i) => i.id));
            render();
            const { categorized, failed } = result.data.summary;
            showAlert(`${categorized} item(s) sorted into departments`
                + (failed.length ? `, ${failed.length} not sorted: press the button again.` : '.'),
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

// Items grouped for display: first the ones with no department (department
// null), then one group per department in the given order; departments not in
// the list (if any) come last. Empty groups are left out.
export function groupByDepartment(items, departments) {
    const order = [null, ...departments];
    const groups = new Map(order.map((d) => [d, []]));
    for (const item of items) {
        const key = item.category || null;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    }
    return [...groups].filter(([, list]) => list.length).map(([department, list]) => ({ department, items: list }));
}

// "Meat & Fish" -> "meat-fish": CSS class of the department colour
export function departmentSlug(department) {
    return String(department).toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
}

function formatDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
