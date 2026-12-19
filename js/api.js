import { config } from './config.js';
import { getToken, logout } from './auth.js';

export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

// Every call to the orchestrator goes through here: it adds the token,
// sends JSON, and turns error responses ({ "error": "..." }) into ApiError.
export async function api(path, { method = 'GET', body } = {}) {
    const headers = { Authorization: `Bearer ${getToken()}` };
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    let response;
    try {
        response = await fetch(config.orchestratorUrl + path, {
            method,
            headers,
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        throw new ApiError(0, 'The server is unreachable. Try again in a moment.');
    }

    if (response.status === 401) {
        logout();
        throw new ApiError(401, 'Your session has expired: please log in again.');
    }
    if (response.status === 204) return null;

    const data = await response.json().catch(() => null);
    if (!response.ok) {
        throw new ApiError(response.status, data?.error ?? `Request failed (${response.status}).`);
    }
    return data;
}

// One function per orchestrator endpoint (see its openapi.yaml).
export const Api = {
    me: () => api('/api/v1/me'),
    deleteAccount: () => api('/api/v1/me', { method: 'DELETE' }),
    linkTelegram: (chatId) => api('/api/v1/me/telegram', { method: 'PUT', body: { chat_id: chatId } }),
    unlinkTelegram: () => api('/api/v1/me/telegram', { method: 'DELETE' }),
    departments: () => api('/api/v1/departments'),
    favorites: () => api('/api/v1/favorites'),

    lists: () => api('/api/v1/lists?limit=100'),
    createList: (name) => api('/api/v1/lists', { method: 'POST', body: { list_name: name } }),
    getList: (id) => api(`/api/v1/lists/${id}`),
    renameList: (id, name) => api(`/api/v1/lists/${id}`, { method: 'PATCH', body: { list_name: name } }),
    deleteList: (id) => api(`/api/v1/lists/${id}`, { method: 'DELETE' }),
    categorize: (id) => api(`/api/v1/lists/${id}/categorize`, { method: 'POST' }),
    shareTelegram: (id) => api(`/api/v1/lists/${id}/share/telegram`, { method: 'POST' }),

    addItem: (listId, item) => api(`/api/v1/lists/${listId}/items`, { method: 'POST', body: item }),
    updateItem: (listId, itemId, patch) =>
        api(`/api/v1/lists/${listId}/items/${itemId}`, { method: 'PATCH', body: patch }),
    deleteItem: (listId, itemId) => api(`/api/v1/lists/${listId}/items/${itemId}`, { method: 'DELETE' }),
};
