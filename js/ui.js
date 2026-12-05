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

export function clearAlert() {
    document.querySelector('#alerts').innerHTML = '';
}

export function spinner() {
    return `
        <div class="text-center py-5">
            <div class="spinner-border text-success" role="status">
                <span class="visually-hidden">Loading...</span>
            </div>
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
