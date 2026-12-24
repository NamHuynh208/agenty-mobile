import { providerById, providerForEndpoint } from './providers.js';

const KEY = 'agenty-mobile-preferences-v1';
export const CONNECTIONS_KEY = 'agenty-mobile-connections-v1';
export const defaults = { theme: 'system', saveHistory: false };
function read(key, store) { try { const v = JSON.parse(store.getItem(key)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
const text = v => typeof v === 'string' ? v : '';

export function loadPreferences(store = localStorage) {
  const value = read(KEY, store);
  return { theme: ['system', 'light', 'dark'].includes(value.theme) ? value.theme : 'system', saveHistory: value.saveHistory === true };
}
export function savePreferences(value, store = localStorage) {
  // Giữ endpoint/model của bản cũ trong mục này cho tới khi kết nối được lưu theo dạng mới.
  store.setItem(KEY, JSON.stringify({ ...read(KEY, store), theme: value.theme, saveHistory: value.saveHistory === true }));
}

// { provider: id đang dùng, items: { [id]: { key, model, endpoint (chỉ 'custom') } } }
export function loadConnections(store = localStorage) {
  const value = read(CONNECTIONS_KEY, store), items = {};
  for (const [id, item] of Object.entries(value.items || {})) if (providerById(id) && item) items[id] = { key: text(item.key), model: text(item.model), ...(id === 'custom' ? { endpoint: text(item.endpoint) } : {}) };
  if (providerById(value.provider)) return { provider: value.provider, items };
  const old = read(KEY, store), provider = text(old.endpoint) ? providerForEndpoint(old.endpoint).id : 'openai';
  return { provider, items: { [provider]: { key: '', model: text(old.model), ...(provider === 'custom' ? { endpoint: old.endpoint } : {}) } } };
}
// Địa chỉ của nhà cung cấp có sẵn luôn lấy từ mã nguồn, nên khoá của họ không thể đi tới nơi khác.
export function connectionFor(connections, id = connections.provider) {
  const item = connections.items[id] || {};
  return { provider: id, endpoint: id === 'custom' ? item.endpoint || '' : providerById(id).endpoint, key: item.key || '', model: item.model || '' };
}
export function withConnection(connections, { provider, endpoint, key, model }) {
  return { provider, items: { ...connections.items, [provider]: { key, model, ...(provider === 'custom' ? { endpoint } : {}) } } };
}
export function withoutKeys(connections) {
  return { ...connections, items: Object.fromEntries(Object.entries(connections.items).map(([id, item]) => [id, { ...item, key: '' }])) };
}
export function saveConnections(connections, store = localStorage) { store.setItem(CONNECTIONS_KEY, JSON.stringify(connections)); }

export function saveHistory(messages, enabled, store = localStorage) {
  if (!enabled) { store.removeItem('agenty-mobile-chat-v1'); return; }
  store.setItem('agenty-mobile-chat-v1', JSON.stringify(messages.slice(-30).map(m => ({ role: m.role, content: m.content.slice(0, 12000) }))));
}
export function loadHistory(enabled, store = localStorage) {
  if (!enabled) return [];
  try {
    const value = JSON.parse(store.getItem('agenty-mobile-chat-v1') || '[]');
    if (!Array.isArray(value)) return [];
    return value.filter(m => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string').slice(-30).map(m => ({ role: m.role, content: m.content.slice(0, 12000) }));
  } catch { return []; }
}
