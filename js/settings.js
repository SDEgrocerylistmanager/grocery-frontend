import { Api } from './api.js';
import { leaveDeletedAccount } from './auth.js';
import { openDialog } from './dialog.js';
import { askTelegramLink } from './telegramLink.js';
import { escapeHtml, showToast, spinner, withErrors } from './ui.js';

// Settings page: whether Telegram is linked, and deleting the account.
// Linking uses the same pop-up as "Share on Telegram" (see telegramLink.js).
export async function renderSettingsPage(app, isCurrent) {
    let chatId = null;

    function render() {
        app.innerHTML = `
            <a href="#/" class="back-link">All lists</a>
            <h1 class="page-title">Settings</h1>
            <section class="panel">
                <h2 class="panel-title">Telegram</h2>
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
            </section>
            <section class="panel">
                <h2 class="panel-title">Account</h2>
                <p>Delete your lists, items, favorites and Telegram link, then your login.</p>
                <div class="panel-actions">
                    <button class="btn btn-quiet btn-quiet-danger" data-action="delete-account">Delete account</button>
                </div>
            </section>`;
    }

    // Nothing is sent before the user confirms. Once the app data is deleted,
    // the browser goes to Authentik to delete the login as well.
    async function deleteAccount() {
        const confirmed = await openDialog({
            title: 'Are you sure?',
            text: 'Your lists, items, favorites and Telegram link will be deleted, then your login.'
                + ' This cannot be undone.',
            submitLabel: 'Delete account',
            danger: true,
        });
        if (!confirmed || !isCurrent()) return;
        if (await withErrors(() => Api.deleteAccount()) === null) leaveDeletedAccount();
    }

    app.onclick = async (event) => {
        const action = event.target.closest('button[data-action]')?.dataset.action;
        if (action === 'link') {
            if (!await askTelegramLink() || !isCurrent()) return;
            const me = await withErrors(() => Api.me());
            if (!me || !isCurrent()) return;
            chatId = me.data.telegram_chat_id;
            render();
            showToast('Telegram linked: you can now share your lists.');
        } else if (action === 'unlink') {
            if (await withErrors(() => Api.unlinkTelegram()) === null) {
                chatId = null;
                render();
            }
        } else if (action === 'delete-account') {
            await deleteAccount();
        }
    };

    app.innerHTML = spinner();
    const me = await withErrors(() => Api.me());
    if (!me || !isCurrent()) return;
    chatId = me.data.telegram_chat_id;
    render();
}
