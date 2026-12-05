import {
    currentUsername, getToken, lastUsername, loginUrl, logout, saveToken, switchAccount, tokenFromHash,
} from './auth.js';
import { renderListPage, renderListsPage } from './lists.js';
import { renderSettingsPage } from './settings.js';
import { clearAlert, escapeHtml } from './ui.js';

// Pages, chosen by the part of the URL after #:
//   #/              all lists
//   #/lists/42      one list
//   #/settings      Telegram link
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
        ? `<a class="btn btn-success btn-lg w-100 mb-2" href="${escapeHtml(loginUrl())}">
               Continue as <strong>${escapeHtml(last)}</strong>
           </a>
           <button class="btn btn-outline-secondary w-100" id="switch-account">Use another account</button>`
        : `<a class="btn btn-success btn-lg" href="${escapeHtml(loginUrl())}">Log in</a>`;
    app.innerHTML = `
        <div class="row justify-content-center">
            <div class="col-md-6 col-lg-5">
                <div class="card shadow-sm text-center">
                    <div class="card-body p-4">
                        <h1 class="h4">${last ? 'Welcome back' : 'Welcome'}</h1>
                        <p class="text-body-secondary">
                            Create your grocery lists, sort them by supermarket department
                            and share them on Telegram.
                        </p>
                        ${actions}
                    </div>
                </div>
            </div>
        </div>`;
    app.querySelector('#switch-account')?.addEventListener('click', switchAccount);
}

function renderNav() {
    navUser.innerHTML = `
        <span class="navbar-text d-none d-sm-inline">${escapeHtml(currentUsername())}</span>
        <a class="btn btn-sm btn-outline-light" href="#/settings">Telegram</a>
        <button class="btn btn-sm btn-light" id="logout">Log out</button>`;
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
