# Static files served by nginx, as an unprivileged user (port 8000)
FROM nginxinc/nginx-unprivileged:1.27-alpine

# Browser-facing addresses (override them in docker compose)
ENV ORCHESTRATOR_URL=http://localhost:8004 \
    SSO_URL=http://localhost:8002 \
    TELEGRAM_BOT_USERNAME=

COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --chmod=755 docker/40-write-config.sh /docker-entrypoint.d/40-write-config.sh
COPY index.html favicon.ico manifest.webmanifest sw.js /usr/share/nginx/html/
COPY icons /usr/share/nginx/html/icons
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js

# Only config.js is rewritten at startup, so only it belongs to nginx
USER root
RUN chown nginx /usr/share/nginx/html/js/config.js
USER nginx

EXPOSE 8000
