#!/bin/sh
# Run by the nginx image at startup (scripts in /docker-entrypoint.d/):
# writes js/config.js with the service addresses of this deployment.
set -eu

check_url() {
    case "$2" in
        http://*|https://*) ;;
        *) echo "$1 must start with http:// or https://, got: $2" >&2; exit 1 ;;
    esac
    case "$2" in
        *\'*|*\\*|*' '*) echo "$1 contains invalid characters" >&2; exit 1 ;;
    esac
}

check_url ORCHESTRATOR_URL "$ORCHESTRATOR_URL"
check_url SSO_URL "$SSO_URL"

# Optional: Telegram usernames are letters, digits and _ (an @ in front is allowed)
TELEGRAM_BOT_USERNAME="${TELEGRAM_BOT_USERNAME:-}"
case "$TELEGRAM_BOT_USERNAME" in
    *[!@A-Za-z0-9_]*) echo "TELEGRAM_BOT_USERNAME contains invalid characters" >&2; exit 1 ;;
esac

cat > /usr/share/nginx/html/js/config.js <<EOF
// Written at container startup by 40-write-config.sh
export const config = {
    orchestratorUrl: '${ORCHESTRATOR_URL%/}',
    ssoUrl: '${SSO_URL%/}',
    telegramBotUsername: '${TELEGRAM_BOT_USERNAME}',
};
EOF
