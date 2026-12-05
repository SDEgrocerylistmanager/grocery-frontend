/* global bootstrap -- loaded by index.html from the CDN */
import { Api } from './api.js';
import { config } from './config.js';

const CHAT_ID = /^-?\d{1,20}$/;

// Address of the bot chat, or null if TELEGRAM_BOT_USERNAME is not set.
export function botUrl(username = config.telegramBotUsername) {
    const name = (username || '').replace(/^@/, '');
    return /^[A-Za-z0-9_]{5,32}$/.test(name) ? `https://t.me/${name}` : null;
}

// Opens the "Link Telegram" pop-up (markup in index.html). The user presses
// Start in the bot and pastes the chat id the bot sends back; the chat id is
// saved in the user's profile through the orchestrator.
// Resolves to true once the chat id is saved, false if the pop-up is closed.
export function askTelegramLink({ submitLabel = 'Link' } = {}) {
    const element = document.querySelector('#telegram-modal');
    const modal = bootstrap.Modal.getOrCreateInstance(element);
    const form = element.querySelector('form');
    const input = form.elements.chat_id;
    const error = element.querySelector('[data-error]');
    const submit = element.querySelector('[data-submit]');
    const link = element.querySelector('[data-bot-link]');

    const url = botUrl();
    link.classList.toggle('d-none', !url);
    if (url) link.href = url;
    element.querySelector('[data-bot-name]').textContent = url
        ? `@${config.telegramBotUsername.replace(/^@/, '')}`
        : 'our bot';

    form.reset();
    input.classList.remove('is-invalid');
    submit.textContent = submitLabel;

    function showError(message) {
        error.textContent = message;
        input.classList.add('is-invalid');
        input.focus();
    }

    return new Promise((resolve) => {
        let linked = false;

        form.onsubmit = async (event) => {
            event.preventDefault();
            const chatId = input.value.trim();
            if (!CHAT_ID.test(chatId)) {
                showError('Paste the number the bot sent you (digits only).');
                return;
            }
            submit.disabled = true;
            try {
                await Api.linkTelegram(chatId);
                linked = true;
                modal.hide();
            } catch (err) {
                if (err.status === 401) modal.hide(); // logged out: main.js shows the login
                else showError(err.message);
            } finally {
                submit.disabled = false;
            }
        };

        element.addEventListener('shown.bs.modal', () => input.focus(), { once: true });
        element.addEventListener('hidden.bs.modal', () => {
            form.onsubmit = null;
            resolve(linked);
        }, { once: true });
        modal.show();
    });
}
