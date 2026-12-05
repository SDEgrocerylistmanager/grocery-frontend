import { Api } from './api.js';
import { askTelegramLink } from './telegramLink.js';
import { escapeHtml, showAlert, spinner, withErrors } from './ui.js';

// Settings page: shows whether Telegram is linked. Linking uses the same
// pop-up as "Share on Telegram" (see telegramLink.js).
export async function renderSettingsPage(app, isCurrent) {
    let chatId = null;

    function render() {
        app.innerHTML = `
            <a href="#/" class="btn btn-link px-0 mb-2">&larr; All lists</a>
            <h1 class="h3 mb-3">Telegram</h1>
            <div class="card">
                <div class="card-body">
                    ${chatId
                        ? `<p>Your lists are sent to the chat <code>${escapeHtml(chatId)}</code>.</p>
                           <button class="btn btn-outline-secondary" data-action="link">Change chat</button>
                           <button class="btn btn-outline-danger" data-action="unlink">Unlink</button>`
                        : `<p>Telegram is not linked yet: link it to share your lists there.</p>
                           <button class="btn btn-success" data-action="link">Link Telegram</button>`}
                </div>
            </div>`;
    }

    app.onclick = async (event) => {
        const action = event.target.closest('button[data-action]')?.dataset.action;
        if (action === 'link') {
            if (!await askTelegramLink() || !isCurrent()) return;
            const me = await withErrors(() => Api.me());
            if (!me || !isCurrent()) return;
            chatId = me.data.telegram_chat_id;
            render();
            showAlert('Telegram linked: you can now share your lists.', 'success');
        } else if (action === 'unlink') {
            if (await withErrors(() => Api.unlinkTelegram()) === null) {
                chatId = null;
                render();
            }
        }
    };

    app.innerHTML = spinner();
    const me = await withErrors(() => Api.me());
    if (!me || !isCurrent()) return;
    chatId = me.data.telegram_chat_id;
    render();
}
