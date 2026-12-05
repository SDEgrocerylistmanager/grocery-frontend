// Addresses of the services the browser talks to.
// These defaults work for local development; in the Docker image this file
// is rewritten at startup from ORCHESTRATOR_URL, SSO_URL and
// TELEGRAM_BOT_USERNAME
// (see docker/40-write-config.sh).
export const config = {
    orchestratorUrl: 'http://localhost:8004',
    ssoUrl: 'http://localhost:8002',
    // Optional, e.g. 'grocery_list_bot': adds an "Open the bot" link (t.me/...)
    telegramBotUsername: '',
};
