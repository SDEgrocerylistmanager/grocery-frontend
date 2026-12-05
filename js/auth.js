import { config } from './config.js';

// The token lives in sessionStorage: it survives a page refresh but is
// dropped when the tab is closed. It is never sent anywhere but the
// orchestrator (see api.js).
const STORAGE_KEY = 'grocery.token';

// After login the SSO service redirects to
//   FRONTEND_URL#access_token=...&id_token=...&token_type=Bearer&expires_in=300
// Returns the access token from such a hash, or null.
export function tokenFromHash(hash) {
    if (!hash || !hash.includes('access_token=')) return null;
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    return params.get('access_token') || null;
}

// Reads the claims of a JWT. This does NOT verify the signature: it is only
// for display (username) and to know when the token expires. The
// orchestrator verifies every token through the SSO service.
export function decodeJwtPayload(token) {
    try {
        const part = token.split('.')[1];
        const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
        const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
        return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
        return null;
    }
}

export function isExpired(token, nowSeconds = Date.now() / 1000) {
    const exp = decodeJwtPayload(token)?.exp;
    return typeof exp !== 'number' || exp <= nowSeconds;
}

export function saveToken(token) {
    sessionStorage.setItem(STORAGE_KEY, token);
}

// The current token, or null if there is none or it has expired.
export function getToken() {
    const token = sessionStorage.getItem(STORAGE_KEY);
    if (!token) return null;
    if (isExpired(token)) {
        sessionStorage.removeItem(STORAGE_KEY);
        return null;
    }
    return token;
}

// Name to show in the navbar.
export function currentUsername() {
    const token = getToken();
    const claims = token && decodeJwtPayload(token);
    return claims?.preferred_username || claims?.email || 'User';
}

export function loginUrl() {
    return `${config.ssoUrl}/auth/login`;
}

// Forgets the token and tells main.js to redraw the page.
// Note: the Authentik session stays open, so the next login may not ask
// for the password again.
export function logout() {
    sessionStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event('auth-changed'));
}
