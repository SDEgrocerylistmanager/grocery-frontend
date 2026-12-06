/* global bootstrap -- loaded by index.html from the CDN */

// The app's own pop-up (markup in index.html), instead of the browser's
// confirm() and prompt(): same look as the rest of the app, always in English.
//
// Without `inputLabel` it asks for a confirmation and resolves to true or false.
// With `inputLabel` it asks for one line of text and resolves to the trimmed
// text, or null if the pop-up is closed. An empty text shows `emptyMessage`.
export function openDialog({
    title, text = '', inputLabel = null, value = '', maxLength = 200,
    submitLabel = 'OK', danger = false, emptyMessage = 'This field cannot be empty.',
}) {
    const element = document.querySelector('#dialog-modal');
    const modal = bootstrap.Modal.getOrCreateInstance(element);
    const form = element.querySelector('form');
    const field = element.querySelector('[data-field]');
    const input = element.querySelector('#dialog-input');
    const error = element.querySelector('[data-error]');
    const submit = element.querySelector('[data-submit]');
    const asksText = inputLabel !== null;

    element.querySelector('#dialog-title').textContent = title;
    const paragraph = element.querySelector('[data-text]');
    paragraph.textContent = text;
    paragraph.hidden = !text;
    field.hidden = !asksText;
    element.querySelector('[data-label]').textContent = inputLabel ?? '';
    input.value = value;
    input.maxLength = maxLength;
    input.classList.remove('is-invalid');
    submit.textContent = submitLabel;
    submit.classList.toggle('btn-sign', !danger);
    submit.classList.toggle('btn-alarm', danger);

    return new Promise((resolve) => {
        let answer = asksText ? null : false;

        form.onsubmit = (event) => {
            event.preventDefault();
            if (asksText) {
                const typed = input.value.trim();
                if (!typed) {
                    error.textContent = emptyMessage;
                    input.classList.add('is-invalid');
                    input.focus();
                    return;
                }
                answer = typed;
            } else {
                answer = true;
            }
            modal.hide();
        };
        input.oninput = () => input.classList.remove('is-invalid');

        // Text: focus the field with its text selected. Confirmation: focus
        // Cancel, so Enter alone never deletes anything.
        element.addEventListener('shown.bs.modal', () => {
            if (asksText) input.select();
            else element.querySelector('[data-bs-dismiss="modal"].btn').focus();
        }, { once: true });
        element.addEventListener('hidden.bs.modal', () => {
            form.onsubmit = null;
            resolve(answer);
        }, { once: true });
        modal.show();
    });
}
