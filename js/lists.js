import { Api } from './api.js';
import { openDialog } from './dialog.js';
import { askTelegramLink } from './telegramLink.js';
import {
    escapeHtml, showAlert, showFieldError, showToast, spinner, withErrors,
} from './ui.js';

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
            <form data-action="create" class="add-bar" novalidate>
                <label class="visually-hidden" for="new-list-name">Name of the new list</label>
                <input id="new-list-name" name="name" class="form-control"
                       placeholder="New list, e.g. Weekly groceries" maxlength="200" required>
                <button class="btn btn-sign">Create list</button>
            </form>
            <p id="new-list-name-error" class="bar-error" hidden></p>
            ${lists.length
                ? `<ul class="list-index">${rows}</ul>`
                : '<p class="empty-note">No lists yet. Give your first one a name above.</p>'}`;
    }

    app.onsubmit = async (event) => {
        event.preventDefault();
        if (event.target.dataset.action !== 'create') return;
        const name = new FormData(event.target).get('name').trim();
        if (!name) {
            showFieldError(event.target.elements.name, 'Give the list a name, e.g. Weekly groceries.');
            return;
        }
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
    let favorites = [];      // products used before: [{ name, category, last_used }]

    function categoryOptions(selected) {
        const none = `<option value="" ${selected ? '' : 'selected'}>No category</option>`;
        return none + departments.map((d) =>
            `<option ${d === selected ? 'selected' : ''}>${escapeHtml(d)}</option>`).join('');
    }

    // Items that "Categorize" has just sorted: they get a short arrival
    // animation in their department (presentation only)
    let justSorted = new Set();

    // True while "Categorize" is working: it can take several seconds (USDA,
    // local model), so the button shows it and does not send it twice
    let sorting = false;

    function sortButton(label) {
        return sorting
            ? `<button class="btn btn-quiet btn-sm" data-action="categorize" disabled aria-busy="true">
                   <span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>Sorting…
               </button>`
            : `<button class="btn btn-quiet btn-sm" data-action="categorize">${label}</button>`;
    }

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
    // the items with no department yet come first, with the Categorize button.
    // "Other" has it too: the orchestrator looks again at the items in there
    function aisles() {
        const groups = groupByDepartment(list.items, departments);
        return groups.map((group) => {
            const unsorted = group.department === null;
            const heading = unsorted
                ? `<h2 class="aisle-sign">
                       <span>Not sorted yet</span><span class="aisle-count">${group.items.length}</span>
                   </h2>
                   ${sortButton('Sort into departments')}`
                : `<h2 class="aisle-sign">
                       <span>${escapeHtml(group.department)}</span>
                       <span class="aisle-count">${group.items.length}</span>
                   </h2>${group.department === 'Other' ? `
                   ${sortButton('Try sorting again')}` : ''}`;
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

            <form data-action="add-item" class="add-bar" novalidate>
                <label class="visually-hidden" for="new-items">Items to add, separated by commas</label>
                <div class="add-field">
                    <input id="new-items" name="item_name" class="form-control"
                           placeholder="Add items, e.g. Milk, Eggs, Bread" maxlength="4000" required
                           autocomplete="off" role="combobox" aria-autocomplete="list"
                           aria-expanded="false" aria-controls="suggest-options">
                    <div class="suggest" hidden>
                        <p class="suggest-title" aria-hidden="true">Bought before</p>
                        <ul id="suggest-options" class="suggest-options" role="listbox" aria-label="Bought before"></ul>
                    </div>
                </div>
                <label class="visually-hidden" for="new-qty">Quantity</label>
                <span class="qty-tag qty-tag-lg">
                    <input id="new-qty" name="quantity" type="number" min="0" step="any" value="1"
                           inputmode="decimal" class="qty-input">
                </span>
                <button class="btn btn-sign">Add</button>
            </form>
            <p id="new-items-error" class="bar-error" hidden></p>

            ${list.items.length
                ? `<div class="aisles">${aisles()}</div>
                   <div class="list-footer">
                       <button class="btn btn-sign" data-action="share">Share on Telegram</button>
                   </div>`
                : '<p class="empty-note">This list is empty. Add what you need above: separate several items with commas.</p>'}`;
        justSorted = new Set();
        bindSuggestions();
    }

    // Suggestions under the add bar: the products used before that are not in
    // the list yet, filtered by what is being typed after the last comma.
    // Picking one adds it at once, with its saved department. The listeners
    // are on the bar itself, which every render() creates again.
    function bindSuggestions() {
        const input = app.querySelector('#new-items');
        const field = input.closest('.add-field');
        const panel = field.querySelector('.suggest');
        const options = panel.querySelector('ul');
        let open = false;
        let active = -1;
        let shown = [];

        function draw() {
            shown = open ? suggestFavorites(favorites, list.items, input.value) : [];
            active = Math.min(active, shown.length - 1);
            const visible = shown.length > 0;
            panel.hidden = !visible;
            field.classList.toggle('is-open', visible);
            input.setAttribute('aria-expanded', String(visible));
            options.innerHTML = shown.map((product, index) => {
                const slug = product.category ? departmentSlug(product.category) : 'other';
                return `
                    <li id="suggest-${index}" role="option" data-index="${index}"
                        class="suggest-option dept-${slug}${index === active ? ' is-active' : ''}"
                        aria-selected="${index === active}">
                        <span class="suggest-name">${escapeHtml(product.name)}</span>
                        <span class="suggest-dept">${escapeHtml(product.category ?? 'Not sorted')}</span>
                    </li>`;
            }).join('');
            if (active >= 0) input.setAttribute('aria-activedescendant', `suggest-${active}`);
            else input.removeAttribute('aria-activedescendant');
        }

        input.addEventListener('focus', () => { open = true; draw(); });
        input.addEventListener('click', () => { if (!open) { open = true; draw(); } });
        input.addEventListener('blur', () => { open = false; active = -1; draw(); });
        input.addEventListener('input', () => { open = true; active = -1; draw(); });
        input.addEventListener('keydown', (event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                if (!open) { open = true; draw(); }
                if (!shown.length) return;
                event.preventDefault();
                const step = event.key === 'ArrowDown' ? 1 : -1;
                active = (active + step + shown.length) % shown.length;
                draw();
            } else if (event.key === 'Enter' && active >= 0) {
                event.preventDefault(); // add the suggestion, not the typed text
                addFavorite(shown[active]);
            } else if (event.key === 'Escape' && shown.length) {
                event.preventDefault();
                open = false;
                active = -1;
                draw();
            }
        });
        // Keep the focus in the bar while clicking a suggestion
        panel.addEventListener('mousedown', (event) => event.preventDefault());
        panel.addEventListener('click', (event) => {
            const option = event.target.closest('[data-index]');
            if (option) addFavorite(shown[Number(option.dataset.index)]);
        });
    }

    async function addFavorite(product) {
        const input = app.querySelector('#new-items');
        const quantityField = app.querySelector('#new-qty');
        const quantity = Number(quantityField.value) > 0 ? Number(quantityField.value) : 1;
        // What was typed before the last comma stays in the bar
        const before = input.value.replace(/[^,;\n]*$/, '').replace(/([,;])$/, '$1 ');
        const result = await withErrors(() => Api.addItem(list.id, {
            item_name: product.name, quantity, category: product.category,
        }));
        if (!result || !isCurrent()) return;
        if (list.items.some((item) => item.id === result.data.id)) replaceItem(result.data);
        else list.items.push(result.data);
        render();
        const newInput = app.querySelector('#new-items');
        newInput.value = before;
        app.querySelector('#new-qty').value = quantityField.value;
        newInput.focus(); // opens the suggestions again for the next product
    }

    // 409 = Telegram not linked yet: ask for the chat id, then try once more
    async function share(retry = true) {
        try {
            const result = await Api.shareTelegram(list.id);
            showToast(`Sent to Telegram: ${result.data.total_items} item(s).`);
        } catch (error) {
            if (error.status !== 409 || !retry) {
                showAlert(error.message);
                return;
            }
            const linked = await askTelegramLink({ submitLabel: 'Link and share' });
            if (linked && isCurrent()) await share(false);
        }
    }

    // render() without losing what is being typed in the add bar
    function renderKeepingAddBar() {
        const input = app.querySelector('#new-items');
        const text = input?.value ?? '';
        const quantity = app.querySelector('#new-qty')?.value;
        const focused = input !== null && document.activeElement === input;
        render();
        const newInput = app.querySelector('#new-items');
        newInput.value = text;
        if (quantity !== undefined) app.querySelector('#new-qty').value = quantity;
        if (focused) newInput.focus();
    }

    function replaceItem(updated) {
        list.items = list.items.map((item) => (item.id === updated.id ? updated : item));
    }

    // Undo of a removal: the same name, quantity and department again
    async function restoreItem(item) {
        const result = await withErrors(() => Api.addItem(list.id, {
            item_name: item.item_name, quantity: item.quantity, category: item.category,
        }));
        if (!result || !isCurrent()) return;
        if (list.items.some((other) => other.id === result.data.id)) replaceItem(result.data);
        else list.items.push(result.data);
        render();
    }

    // Clicks on buttons
    app.onclick = async (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const itemId = Number(button.closest('[data-item-id]')?.dataset.itemId);

        switch (button.dataset.action) {
        case 'delete-item': {
            const removed = list.items.find((item) => item.id === itemId);
            if (await withErrors(() => Api.deleteItem(list.id, itemId)) === null) {
                list.items = list.items.filter((item) => item.id !== itemId);
                render();
                // No confirmation per item: a notice with Undo, which adds it back
                showToast(`Removed ${removed.item_name}.`, {
                    actionLabel: 'Undo',
                    onAction: () => restoreItem(removed),
                });
            }
            break;
        }
        case 'rename': {
            const name = await openDialog({
                title: 'Rename list',
                inputLabel: 'Name of the list',
                value: list.list_name,
                submitLabel: 'Rename',
                emptyMessage: 'Give the list a name.',
            });
            if (!name || name === list.list_name || !isCurrent()) return;
            const result = await withErrors(() => Api.renameList(list.id, name));
            if (result) {
                list.list_name = result.data.list_name;
                render();
            }
            break;
        }
        case 'delete-list': {
            const count = list.items.length;
            const confirmed = await openDialog({
                title: 'Delete this list?',
                text: `"${list.list_name}"${count ? ` and its ${count} item${count === 1 ? '' : 's'}` : ''}`
                    + ' will be deleted. This cannot be undone.',
                submitLabel: 'Delete list',
                danger: true,
            });
            if (!confirmed || !isCurrent()) return;
            if (await withErrors(() => Api.deleteList(list.id)) === null) location.hash = '#/';
            break;
        }
        case 'categorize': {
            if (sorting) return;
            sorting = true;
            render();
            const before = new Map(list.items.map((i) => [i.id, i.category]));
            let result;
            try {
                result = await withErrors(() => Api.categorize(list.id));
            } finally {
                sorting = false;
            }
            if (!isCurrent()) return;
            // Items may have been added, removed or changed meanwhile: keep them
            if (result) {
                const sorted = applySorted(list.items, result.data.items, before);
                list.items = sorted.items;
                justSorted = sorted.changed;
            }
            renderKeepingAddBar();
            if (!result) return;
            const { categorized, failed } = result.data.summary;
            if (failed.length) {
                showAlert(`${categorized} item(s) sorted into departments, `
                    + `${failed.length} not sorted: press the button again.`, 'warning');
            } else if (categorized === 0) {
                showToast('No better department found.');
            } else {
                showToast(`${categorized} item(s) sorted into departments.`);
            }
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
        if (names.length === 0) {
            showFieldError(event.target.elements.item_name,
                'Type what you need, e.g. Milk. Separate several items with commas.');
            return;
        }
        const quantity = Number(form.get('quantity') || 1);
        if (Number.isNaN(quantity) || quantity < 0) {
            showFieldError(event.target.elements.quantity, 'The quantity must be a number, 0 or more.',
                'new-items-error');
            return;
        }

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
        const [listResult, depts, recent] = await Promise.all([
            Api.getList(listId),
            loadDepartments(),
            // Suggestions are a convenience: without them the page still works
            Api.favorites().catch(() => ({ data: [] })),
        ]);
        return { list: listResult.data, departments: depts, favorites: recent.data };
    });
    if (!loaded || !isCurrent()) return;
    ({ list, departments, favorites } = loaded);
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

// Products to suggest while typing in the add bar: the ones not in the list
// and not already typed, matching the text after the last comma (start of the
// name or of one of its words; names starting with it first), at most `max`.
// `favorites` come most used first (frecency) and keep that order otherwise.
export function suggestFavorites(favorites, items, text, max = 8) {
    const typed = String(text ?? '').split(/[,;\n]/);
    const current = typed.pop().trim().replace(/\s+/g, ' ').toLowerCase();
    const taken = new Set([...items.map((item) => item.item_name), ...typed]
        .map((name) => String(name).trim().replace(/\s+/g, ' ').toLowerCase()));
    const rank = (name) => {
        if (name.startsWith(current)) return 0;
        return name.split(' ').some((word) => word.startsWith(current)) ? 1 : -1;
    };
    return favorites
        .map((product) => ({ product, rank: rank(product.name.toLowerCase()) }))
        .filter(({ product, rank: r }) => r >= 0 && !taken.has(product.name.toLowerCase()))
        .sort((a, b) => a.rank - b.rank) // stable: most used first within a rank
        .slice(0, max)
        .map(({ product }) => product);
}

// After "Categorize": the departments it found, applied to the items shown
// now. Items added or removed while it was working stay as they are, and so
// does a department the user changed meanwhile. `before` maps id -> category
// when the button was pressed; `changed` has the ids that got a department.
export function applySorted(current, sorted, before) {
    const found = new Map(sorted.map((item) => [item.id, item.category]));
    const changed = new Set();
    const items = current.map((item) => {
        if (!found.has(item.id) || !before.has(item.id)) return item; // added meanwhile
        const category = found.get(item.id);
        const old = before.get(item.id);
        if (!category || category === old || item.category !== old) return item;
        changed.add(item.id);
        return { ...item, category };
    });
    return { items, changed };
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
