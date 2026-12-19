import {
    currentUsername, getToken, lastUsername, loginUrl, logout, saveToken, switchAccount, tokenFromHash,
} from './auth.js';
import { renderListPage, renderListsPage } from './lists.js';
import { setupInstall } from './pwa.js';
import { renderSettingsPage } from './settings.js';
import { clearAlert, escapeHtml } from './ui.js';

// Pages, chosen by the part of the URL after #:
//   #/              all lists
//   #/lists/42      one list
//   #/settings      Telegram link, delete account
// Changing location.hash fires 'hashchange', which calls route() again.

const app = document.querySelector('#app');
const navUser = document.querySelector('#nav-user');
let navigation = 0;

// After a logout the page offers to continue as the same user (the Authentik
// session is still open: no password) or to use another account (ends the
// Authentik session, so the login asks for the credentials).
function renderLogin() {
    navUser.innerHTML = '';
    const last = lastUsername();
    const actions = last
        ? `<a class="btn btn-sign btn-lg" href="${escapeHtml(loginUrl())}">Continue as ${escapeHtml(last)}</a>
           <button class="btn btn-quiet" id="switch-account">Use another account</button>`
        : `<a class="btn btn-sign btn-lg" href="${escapeHtml(loginUrl())}">Log in</a>`;
    app.innerHTML = `
        <section class="entrance">
            <img class="entrance-logo" src="icons/icon-192.png" alt="" width="112" height="112">
            <h1 class="entrance-title">${last ? 'Welcome back' : 'Your shopping list, in aisle order'}</h1>
            <p class="entrance-text">
                Write down what you need, let the app sort it by supermarket department,
                and send the list to your phone on Telegram.
            </p>
            <div class="entrance-actions">${actions}</div>
            <ul class="entrance-aisles" aria-hidden="true">
                <li class="dept-produce">Produce</li><li class="dept-meat-fish">Meat &amp; Fish</li>
                <li class="dept-dairy">Dairy</li><li class="dept-bakery">Bakery</li>
                <li class="dept-pantry">Pantry</li><li class="dept-beverages">Beverages</li>
                <li class="dept-household">Household</li>
            </ul>
        </section>`;
    app.querySelector('#switch-account')?.addEventListener('click', switchAccount);
}

function renderNav() {
    navUser.innerHTML = `
        <span class="nav-name d-none d-sm-inline">${escapeHtml(currentUsername())}</span>
        <a class="nav-link-sign" href="#/settings">Settings</a>
        <button class="nav-link-sign" id="logout">Log out</button>`;
    navUser.querySelector('#logout').onclick = logout;
}

function route() {
    // Each page checks isCurrent() after loading, so a slow response
    // does not draw over the page the user has moved to.
    const id = ++navigation;
    const isCurrent = () => id === navigation;

    // Remove the listeners of the previous page
    app.onclick = app.onchange = app.onsubmit = null;
    clearAlert();

    if (!getToken()) {
        renderLogin();
        return;
    }
    renderNav();

    const listMatch = location.hash.match(/^#\/lists\/(\d+)$/);
    if (listMatch) renderListPage(app, listMatch[1], isCurrent);
    else if (location.hash === '#/settings') renderSettingsPage(app, isCurrent);
    else renderListsPage(app, isCurrent);
}

// Coming back from the login: keep the token and remove it from the URL,
// so it does not stay in the history or get copied with the link.
const token = tokenFromHash(location.hash);
if (token) {
    saveToken(token);
    history.replaceState(null, '', `${location.pathname}#/`);
}

window.addEventListener('hashchange', route);
window.addEventListener('auth-changed', route);
route();
setupInstall();
