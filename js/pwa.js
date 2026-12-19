// Installation as an app: registers the service worker (sw.js) and shows the
// "Install app" button in the header when the browser offers it.
// Chrome, Edge and Android fire 'beforeinstallprompt'; Safari and Firefox do
// not, so there the button stays hidden and the browser's own menu is used
// (Share > Add to Home Screen, File > Add to Dock).

export function setupInstall() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js').catch((error) => {
            console.warn('Service worker not registered:', error);
        });
    }

    const button = document.querySelector('#install-app');
    let installPrompt = null;

    window.addEventListener('beforeinstallprompt', (event) => {
        // Keep the prompt for our button instead of the browser's banner
        event.preventDefault();
        installPrompt = event;
        button.hidden = false;
    });

    button.addEventListener('click', async () => {
        if (!installPrompt) return;
        button.hidden = true;
        installPrompt.prompt();
        await installPrompt.userChoice;
        // A prompt can be shown only once
        installPrompt = null;
    });

    window.addEventListener('appinstalled', () => {
        installPrompt = null;
        button.hidden = true;
    });
}
