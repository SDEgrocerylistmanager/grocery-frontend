import { config } from './config.js';

// The token lives in sessionStorage: it survives a page refresh but is
// dropped when the tab is closed. It is never sent anywhere but the
// orchestrator (see api.js).
const STORAGE_KEY = 'grocery.token';
// Name of the last user who logged out, for "Continue as ..." on the login page.
// localStorage: it survives closing the tab. It is only a name, not a credential.
const LAST_USER_KEY = 'grocery.lastUser';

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

function usernameFrom(token) {
    const claims = token && decodeJwtPayload(token);
    return claims?.preferred_username || claims?.email || null;
}

// Name to show in the navbar.
export function currentUsername() {
    return usernameFrom(getToken()) || 'User';
}

// Last user who logged out on this browser, or null.
export function lastUsername() {
    return localStorage.getItem(LAST_USER_KEY);
}

export function loginUrl() {
    return `${config.ssoUrl}/auth/login`;
}

export function logoutUrl() {
    return `${config.ssoUrl}/auth/logout`;
}

export function deleteAccountUrl() {
    return `${config.ssoUrl}/auth/delete-account`;
}

// Forgets the token and the name for "Continue as ...", then leaves the app.
function forgetUserAndGo(url) {
    localStorage.removeItem(LAST_USER_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    window.location.assign(url);
}

// "Log out" button, and expired token: forgets the app token only, then
// main.js shows the login page. The Authentik session stays open, so
// "Continue as <user>" logs in again without the password.
export function logout() {
    // The stored token may be expired: read the name from it anyway
    const name = usernameFrom(sessionStorage.getItem(STORAGE_KEY));
    if (name) localStorage.setItem(LAST_USER_KEY, name);
    sessionStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event('auth-changed'));
}

// "Use another account": also ends the Authentik session (through the SSO
// service). Authentik sends the browser back here, and the next login asks
// for the credentials, so anyone can log in.
export function switchAccount() {
    forgetUserAndGo(logoutUrl());
}

// After "Delete account" has deleted the app data: Authentik deletes the login
// too (it asks for a confirmation on its own page), then sends the browser back
// to the login page.
export function leaveDeletedAccount() {
    forgetUserAndGo(deleteAccountUrl());
}
