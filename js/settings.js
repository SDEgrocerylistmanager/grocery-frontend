import { Api } from './api.js';
import { askTelegramLink } from './telegramLink.js';
import { escapeHtml, showAlert, spinner, withErrors } from './ui.js';

// Settings page: shows whether Telegram is linked. Linking uses the same
// pop-up as "Share on Telegram" (see telegramLink.js).
export async function renderSettingsPage(app, isCurrent) {
    let chatId = null;

    function render() {
        app.innerHTML = `
            <a href="#/" class="back-link">All lists</a>
            <h1 class="page-title">Telegram</h1>
            <div class="panel">
                ${chatId
                    ? `<p>Your lists are sent to the Telegram chat <span class="chat-id">${escapeHtml(chatId)}</span>.</p>
                       <div class="panel-actions">
                           <button class="btn btn-quiet" data-action="link">Change chat</button>
                           <button class="btn btn-quiet btn-quiet-danger" data-action="unlink">Unlink</button>
                       </div>`
                    : `<p>Telegram is not linked yet. Link it to send your lists to your phone.</p>
                       <div class="panel-actions">
                           <button class="btn btn-sign" data-action="link">Link Telegram</button>
                       </div>`}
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
