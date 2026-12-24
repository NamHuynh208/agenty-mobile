import { providerById, providerForEndpoint } from './providers.js';

const KEY = 'agenty-mobile-preferences-v1';
export const CONNECTIONS_KEY = 'agenty-mobile-connections-v1';
export const defaults = { theme: 'system', saveHistory: true };
function read(key, store) { try { const v = JSON.parse(store.getItem(key)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
const text = v => typeof v === 'string' ? v : '';

// Bản cũ tự ghi saveHistory: false mỗi lần lưu cài đặt, nên chỉ tin giá trị đi kèm historyChosen.
export function historyWasOff(store = localStorage) { const value = read(KEY, store); return value.saveHistory === false && value.historyChosen !== true; }
export function loadPreferences(store = localStorage) {
  const value = read(KEY, store);
  return { theme: ['system', 'light', 'dark'].includes(value.theme) ? value.theme : 'system', saveHistory: value.historyChosen !== true || value.saveHistory === true };
}
export function savePreferences(value, store = localStorage) {
  // Giữ endpoint/model của bản cũ trong mục này cho tới khi kết nối được lưu theo dạng mới.
  store.setItem(KEY, JSON.stringify({ ...read(KEY, store), theme: value.theme, saveHistory: value.saveHistory === true, historyChosen: true }));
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

// Lịch sử là danh sách cuộc trò chuyện, mới nhất đứng đầu. Bản cũ lưu một mảng tin nhắn duy nhất ở cùng khoá này.
export const HISTORY_KEY = 'agenty-mobile-chat-v1';
const cleanMessages = list => list.filter(m => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string').slice(-30).map(m => ({ role: m.role, content: m.content.slice(0, 12000) }));
export function saveHistory(chats, enabled, store = localStorage) {
  if (!enabled) { store.removeItem(HISTORY_KEY); return; }
  // Trình duyệt cho khoảng 5 MB mỗi trang: đầy thì bỏ các cuộc cũ nhất.
  let room = 2_000_000;
  const kept = chats.slice(0, 30).map(c => ({ id: c.id, messages: cleanMessages(c.messages) })).filter(c => (room -= JSON.stringify(c).length) > 0);
  store.setItem(HISTORY_KEY, JSON.stringify(kept));
}
export function loadHistory(enabled, store = localStorage) {
  if (!enabled) return [];
  try {
    const value = JSON.parse(store.getItem(HISTORY_KEY) || '[]');
    if (!Array.isArray(value)) return [];
    const chats = value.some(m => m?.role) ? [{ messages: value }] : value;
    return chats.filter(c => Array.isArray(c?.messages)).map(c => ({ id: text(c.id) || crypto.randomUUID(), messages: cleanMessages(c.messages) })).filter(c => c.messages.length).slice(0, 30);
  } catch { return []; }
}
