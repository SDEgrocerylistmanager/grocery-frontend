// Small helpers shared by the pages.

// ALWAYS pass user text (list names, item names, server messages) through
// this before putting it in innerHTML, or a name like <img onerror=...>
// would run as code in the page (XSS).
export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Shows a dismissible Bootstrap alert above the page.
export function showAlert(message, type = 'danger') {
    const box = document.querySelector('#alerts');
    box.innerHTML = `
        <div class="alert alert-${type} alert-dismissible fade show" role="alert">
            ${escapeHtml(message)}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        </div>`;
}

// Called on every page change: also takes away the notice at the bottom
export function clearAlert() {
    document.querySelector('#alerts').innerHTML = '';
    hideToast();
}

// A short notice at the bottom of the screen, gone after a few seconds:
// for things that went well ("Removed milk."), optionally with one action
// ("Undo"). Errors stay in showAlert, at the top, until closed.
let toastTimer = null;

export function showToast(message, { actionLabel = null, onAction = null, timeout = 6000 } = {}) {
    const area = document.querySelector('#toasts');
    clearTimeout(toastTimer);
    area.innerHTML = `
        <div class="toast-note">
            <span class="toast-text">${escapeHtml(message)}</span>
            ${actionLabel ? `<button type="button" class="toast-action">${escapeHtml(actionLabel)}</button>` : ''}
            <button type="button" class="btn-close btn-close-white" aria-label="Close"></button>
        </div>`;
    area.querySelector('.btn-close').onclick = hideToast;
    const action = area.querySelector('.toast-action');
    if (action) {
        action.onclick = () => {
            hideToast();
            onAction();
        };
    }
    toastTimer = setTimeout(hideToast, timeout);
}

export function hideToast() {
    clearTimeout(toastTimer);
    const area = document.querySelector('#toasts');
    if (area) area.innerHTML = '';
}

// Error under one of the add bars, instead of the browser's own bubble
// ("Please fill out this field", in the language of the browser). The box is
// the element with id "<id of the bar's main field>-error". It goes away as
// soon as the field changes.
export function showFieldError(input, message, boxId = `${input.id}-error`) {
    const box = document.getElementById(boxId);
    box.textContent = message;
    box.hidden = false;
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', boxId);
    input.focus();
    input.addEventListener('input', () => {
        box.hidden = true;
        input.classList.remove('is-invalid');
        input.removeAttribute('aria-invalid');
    }, { once: true });
}

export function spinner() {
    return `
        <div class="loading" role="status">
            <div class="spinner-border" aria-hidden="true"></div>
            <span class="visually-hidden">Loading</span>
        </div>`;
}

// Runs an async action and shows its error, if any, as an alert.
export async function withErrors(action) {
    try {
        return await action();
    } catch (error) {
        showAlert(error.message);
        return undefined;
    }
}
