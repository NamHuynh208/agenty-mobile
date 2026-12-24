import './style.css';
import { LIMITS, documentContext, validateChanges, createWord, createSpreadsheet, createSlides } from './office.js';
import { chat, listModels, normalizeEndpoint, parseProposal, CHAT_SYSTEM, EDIT_SYSTEM } from './api.js';
import { loadPreferences, historyWasOff, savePreferences, loadHistory, saveHistory, loadConnections, saveConnections, connectionFor, withConnection, withoutKeys, CONNECTIONS_KEY, HISTORY_KEY } from './storage.js';
import { PROVIDERS, providerById } from './providers.js';
import { parseMarkdown, parseInline } from './markdown.js';

const $ = s => document.querySelector(s);
const h = (tag, attrs = {}, ...children) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'className') el.className = v;
    else if (k === 'checked') el.checked = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c !== null && c !== undefined) el.append(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  return el;
};
const paths = { menu: 'M4 9h16M4 15h16', down: 'm7 10 5 5 5-5', newchat: 'M12 4H9a5 5 0 0 0-5 5v6a5 5 0 0 0 5 5h6a5 5 0 0 0 5-5v-3M9 15l.8-3.3 8-8 2.5 2.5-8 8Z', copy: 'M11 8h6a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3v-7a3 3 0 0 1 3-3ZM16 4.5A3 3 0 0 0 13.5 3H7a3 3 0 0 0-3 3v8a3 3 0 0 0 1.5 2.5', table: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM4 10h16M10 10v10', slides: 'M6 4h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM9 21h6M12 17v4', chat: 'M21 11a8 8 0 0 1-8 8H7l-5 3 2-6a8 8 0 1 1 17-5Z', file: 'M13 3H8a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V9ZM13 3v3a3 3 0 0 0 3 3h3M9 13h6M9 17h4', settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM10.4 3h3.2l.6 2.5 2 1.2 2.5-.8 1.6 2.8-1.9 1.8v3l1.9 1.8-1.6 2.8-2.5-.8-2 1.2-.6 2.5h-3.2l-.6-2.5-2-1.2-2.5.8-1.6-2.8 1.9-1.8v-3L3.7 8.7l1.6-2.8 2.5.8 2-1.2Z', panel: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM9.5 4v16', more: 'M12 5.5h.01M12 12h.01M12 18.5h.01', trash: 'M5 7h14M10 7V4h4v3M7 7l1 11a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2l1-11', attach: 'm8 12 6-6a4 4 0 0 1 6 6l-9 9a6 6 0 0 1-8-8l9-9m-6 11 9-9', send: 'm12 20 0-16m-6 6 6-6 6 6', stop: 'M6 6h12v12H6z', plus: 'M12 5v14M5 12h14', close: 'm6 6 12 12M18 6 6 18', arrow: 'm9 5 7 7-7 7', check: 'm5 12 4 4L19 6', download: 'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4', shield: 'm12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Z', edit: 'm4 16 12-12 4 4L8 20H4Z', blank: 'M0 0', moon: 'M20 15a8 8 0 0 1-11-11A9 9 0 1 0 20 15Z' };
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  const p = document.createElementNS(svg.namespaceURI, 'path'); p.setAttribute('d', paths[name] || paths.file); svg.append(p); return svg;
}
const button = (text, action, cls = 'button', iconName) => h('button', { type: 'button', className: cls, onClick: action }, iconName ? icon(iconName) : null, text);
const iconButton = (name, label, action) => h('button', { type: 'button', className: 'icon-button', 'aria-label': label, title: label, onClick: action }, icon(name));
const notice = (text, tone = '') => h('div', { className: `notice ${tone}` }, text);
const state = { prefs: loadPreferences(), connections: loadConnections(), asked: '', tab: 'chat', document: null, bytes: null, original: null, chats: [], chat: null, proposal: null, busy: null, controller: null, consent: false, draft: '', selection: new Set(), filter: '', fileVersion: 0, previewURL: null, updated: false, page: 0, createKind: 'docx', resultName: null, latestNotice: '' };
state.chats = loadHistory(state.prefs.saveHistory); state.chat = state.chats[0] || null;
const worker = new Worker(new URL('./office.worker.js', import.meta.url), { type: 'module' });
const pending = new Map();
worker.onmessage = ({ data }) => { const p = pending.get(data.id); if (!p) return; pending.delete(data.id); data.error ? p.reject(new Error(data.error)) : p.resolve(data); };
worker.onerror = () => { for (const p of pending.values()) p.reject(new Error('Bộ xử lý file dừng. Tải lại trang và mở file gốc; không có file gốc nào bị ghi đè.')); pending.clear(); };
function officeWorker(payload) { const id = crypto.randomUUID(); return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); worker.postMessage({ ...payload, id }); }); }
function config() { return connectionFor(state.connections); }
function flash(text, error = false) { state.latestNotice = text; $('#feedback').replaceChildren(h('div', { className: `notice ${error ? 'error' : ''}` }, h('span', {}, text), iconButton('close', 'Đóng thông báo', clearFeedback))); }
function clearFeedback() { state.latestNotice = ''; $('#feedback').replaceChildren(); }
function persist() { try { saveHistory(state.chats, state.prefs.saveHistory); } catch { flash('Không lưu được lịch sử trên trình duyệt. Hội thoại hiện vẫn trong bộ nhớ; hãy sao chép nội dung cần giữ.', true); } }
function theme() { document.documentElement.dataset.theme = state.prefs.theme; $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); }
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
const brand = () => h('div', { className: 'brand' }, h('img', { src: './icon.svg', alt: '', width: '32', height: '32' }), h('strong', {}, 'Agenty'));
const navButton = (tab, label, glyph, action) => h('button', { type: 'button', 'data-tab': tab, 'aria-label': label, title: label, onClick: action }, icon(glyph), h('span', {}, label));
const mainNav = () => h('nav', { className: 'main-nav', 'aria-label': 'Điều hướng chính' },
  navButton('chat', 'Cuộc trò chuyện mới', 'newchat', () => openChat(null)), navButton('docs', 'Tài liệu', 'file', () => switchTab('docs')),
  h('div', { className: 'recent' }), navButton('settings', 'Cài đặt', 'settings', () => switchTab('settings')));

$('#app').append(
  h('a', { href: '#content', className: 'skip-link' }, 'Đến nội dung'),
  h('aside', { className: 'rail' }, h('div', { className: 'rail-head' }, brand(), iconButton('panel', 'Thu gọn hoặc mở rộng menu', () => $('.rail').classList.toggle('mini'))), mainNav()),
  h('div', { className: 'stage' },
    h('header', { className: 'app-header' }, iconButton('menu', 'Mở menu', () => openDialog($('#drawer'))), h('button', { id: 'api-status', type: 'button', className: 'status-button', 'aria-haspopup': 'dialog', onClick: e => pickModel(e.currentTarget) }), iconButton('newchat', 'Cuộc trò chuyện mới', () => openChat(null))),
    h('main', { id: 'content', tabindex: '-1' }, h('div', { id: 'feedback', role: 'status', 'aria-live': 'polite' }), h('section', { id: 'panel' }))),
  h('dialog', { id: 'drawer', 'aria-label': 'Menu', onClick: e => { if (e.target === e.currentTarget) e.currentTarget.close(); } }, h('div', { className: 'drawer-body' }, h('div', { className: 'drawer-head' }, brand(), iconButton('close', 'Đóng menu', () => $('#drawer').close())), mainNav())),
  h('input', { id: 'file-input', type: 'file', accept: '.docx,.xlsx,.pptx,.pdf', hidden: '', onChange: async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) await openFile(f); } }),
  h('dialog', { id: 'editor-dialog' }),
  h('dialog', { id: 'menu', 'aria-label': 'Lựa chọn', onClick: e => { if (e.target === e.currentTarget) e.currentTarget.close(); } }),
);
theme();
const shortModel = id => id.replace(/^models\//, '');
function modelLabel() { const { key, model } = config(); return key ? shortModel(model) || 'Chọn model' : 'Thêm API'; }
// Tiêu điểm đặt vào cả hộp, để Safari không vẽ viền quanh mục đầu khi mở bằng tay.
function openDialog(d) { d.tabIndex = -1; d.showModal(); d.focus(); }
// Menu bật ra cạnh nút vừa bấm; null là vạch ngăn, chuỗi là dòng ghi chú.
let menuCount = 0;
function openMenu(a, items) {
  const d = $('#menu'), rows = items.map(i => i === null ? h('hr') : typeof i === 'string' ? h('p', { role: 'status' }, i) : h('button', { type: 'button', ...(i.current ? { 'aria-current': 'true' } : {}), onClick: () => { d.close(); i.action(); } }, icon(i.icon), h('span', {}, i.label, i.note ? h('small', {}, i.note) : null)));
  const find = rows.length > 14 ? h('input', { type: 'search', placeholder: 'Tìm model', 'aria-label': 'Tìm model', onInput: e => { const q = e.target.value.trim().toLowerCase(); for (const row of rows) if (row.localName === 'button') row.hidden = !row.textContent.toLowerCase().includes(q); } }) : null;
  d.replaceChildren(...(find ? [find] : []), ...rows); menuCount++;
  d.style.maxHeight = '';
  if (!d.open) openDialog(d);
  const under = innerHeight - a.bottom - 16, over = a.top - 16, down = d.offsetHeight <= under || under >= over;
  d.style.maxHeight = Math.max(180, down ? under : over) + 'px';
  d.style.left = Math.max(8, Math.min(a.left, innerWidth - d.offsetWidth - 8)) + 'px';
  d.style.top = Math.max(8, down ? a.bottom + 8 : a.top - d.offsetHeight - 8) + 'px';
}
// Danh sách của nhà cung cấp gộp cả model không trò chuyện được; ẩn những tên thấy rõ, vẫn gõ tay được trong Cài đặt.
const NOT_CHAT = /embed|whisper|tts|dall-e|image|imagen|moderation|transcri|rerank|realtime|audio|sora|veo/i;
let modelList = { from: '', ids: [] };
async function pickModel(anchor) {
  const now = config(), from = now.endpoint + '\n' + now.key, at = anchor.getBoundingClientRect();
  const others = PROVIDERS.map(p => connectionFor(state.connections, p.id)).filter(c => c.key && c.provider !== now.provider);
  if (!now.key && !others.length) return switchTab('settings');
  const show = (ids, note) => {
    const models = now.key ? [...new Set([now.model, ...ids])].filter(Boolean) : [];
    const groups = [[...models.map(id => ({ icon: id === now.model ? 'check' : 'blank', current: id === now.model, label: shortModel(id), action: () => useConnection(now.provider, id) })), ...(note ? [note] : [])], others.map(c => ({ icon: 'blank', label: providerById(c.provider).name, note: shortModel(c.model) || 'Chưa chọn model', action: () => useConnection(c.provider) })), [{ icon: 'settings', label: 'Cài đặt kết nối', action: () => switchTab('settings') }]];
    openMenu(at, groups.filter(g => g.length).flatMap((g, i) => i ? [null, ...g] : g));
  };
  if (!now.key || modelList.from === from) return show(modelList.ids);
  show([], 'Đang lấy danh sách model…');
  const opened = menuCount;
  let note = '';
  try { modelList = { from, ids: (await listModels(now)).filter(id => !NOT_CHAT.test(id)) }; } catch (e) { note = 'Chưa lấy được danh sách model. ' + e.message; }
  if ($('#menu').open && opened === menuCount) show(note ? [] : modelList.ids, note);
}
function useConnection(id, model) {
  if (state.busy) return flash('Chờ thao tác hiện tại xong hoặc bấm Dừng trước khi đổi kết nối.', true);
  if (id !== state.connections.provider) { state.consent = false; state.proposal = null; }
  state.connections = withConnection(state.connections, { ...connectionFor(state.connections, id), ...(model ? { model } : {}) }); render();
  try { saveConnections(state.connections); } catch { flash('Đã đổi kết nối, nhưng trình duyệt không cho lưu lựa chọn này cho lần sau.', true); }
}
const chatTitle = chat => (chat.messages.find(m => m.role === 'user')?.content || 'Cuộc trò chuyện').trim().split('\n')[0].slice(0, 80);
const recentList = () => state.chats.length ? [h('h2', {}, 'Gần đây'), ...state.chats.map(chat => {
  const title = chatTitle(chat), current = state.tab === 'chat' && chat === state.chat;
  return h('div', { className: 'recent-row' }, h('button', { type: 'button', 'aria-current': current ? 'page' : 'false', onClick: () => openChat(chat) }, h('span', {}, title)),
    iconButton('more', `Tuỳ chọn cho “${title}”`, e => openMenu(e.currentTarget.getBoundingClientRect(), [{ icon: 'trash', label: 'Xoá cuộc trò chuyện', action: () => deleteChat(chat) }])));
})] : [];
function updateHeader() {
  $('#api-status').replaceChildren(h('strong', {}, 'Agenty'), h('span', {}, modelLabel()), icon('down'));
  $('#api-status').setAttribute('aria-label', `Agenty ${modelLabel()}. Đổi kết nối AI`);
  document.querySelectorAll('[data-tab]').forEach(b => { b.setAttribute('aria-current', b.dataset.tab === state.tab && !(state.tab === 'chat' && state.chat) ? 'page' : 'false'); });
  document.querySelectorAll('.recent').forEach(el => el.replaceChildren(...recentList()));
}
function switchTab(tab) { $('#drawer').close(); state.tab = tab; clearFeedback(); render(); $('#content').scrollTop = 0; if (tab === 'chat') showLatest(); }
function showLatest() { ($('.proposal') || [...document.querySelectorAll('.message.user')].at(-1))?.scrollIntoView({ block: 'start' }); }
// Một dòng thì ô nhập là một hàng; dài hơn hoặc có file thì chữ nằm trên, nút nằm dưới.
function growPrompt(el) {
  const box = el.closest('.composer'); box.classList.remove('tall'); el.style.height = 'auto';
  box.classList.toggle('tall', !!state.document || el.scrollHeight > 56);
  el.style.height = el.scrollHeight + 'px';
}
// Enter khi bộ gõ đang ghép chữ là chốt chữ, không phải gửi (Safari chỉ báo bằng keyCode 229).
function sendOnEnter(e) {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
  e.preventDefault(); sendChat(false);
}
function render() {
  const typing = document.activeElement?.id === 'prompt';
  updateHeader();
  $('#panel').replaceChildren(state.tab === 'chat' ? chatPanel() : state.tab === 'docs' ? documentPanel() : settingsPanel());
  if ($('#prompt')) growPrompt($('#prompt'));
  if (typing) $('#prompt')?.focus({ preventScroll: true });
}
function pickFile() { if (state.busy) return flash('Chờ thao tác hiện tại xong hoặc bấm Dừng trước khi đổi file.', true); $('#file-input').click(); }
async function openFile(file) {
  clearFeedback();
  if (state.busy) return;
  if (!/\.(docx|xlsx|pptx|pdf)$/i.test(file.name)) return flash('Chỉ nhận DOCX, XLSX, PPTX hoặc PDF. Không hỗ trợ DOC/XLS/PPT cũ, macro hoặc file có mật khẩu.', true);
  if (!file.size || file.size > LIMITS.fileBytes) return flash('File cần lớn hơn 0 byte và không quá 15 MB để xử lý trên iPhone.', true);
  if (state.updated && !confirm('Bản sửa hiện tại chưa được bảo đảm lưu ra Files. Bạn đã tải/chia sẻ chưa? Mở file khác sẽ đóng bản hiện tại.')) return;
  state.busy = 'Đang đọc tài liệu…'; render();
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let doc;
    if (/\.pdf$/i.test(file.name)) doc = await (await import('./pdf.js')).inspectPDF(bytes, file.name);
    else doc = (await officeWorker({ action: 'open', bytes, name: file.name })).document;
    state.document = doc; state.bytes = bytes; state.original = bytes.slice(); state.proposal = null; state.consent = false; state.selection.clear(); state.filter = ''; state.page = 0; state.updated = false; state.resultName = null; state.fileVersion++;
    setPDFPreview(); flash(`Đã mở ${file.name}. Chưa gửi nội dung tới API.`);
  } catch (e) { flash(e.message, true); }
  finally { state.busy = null; render(); }
}
function setPDFPreview() { if (state.previewURL) URL.revokeObjectURL(state.previewURL); state.previewURL = state.document?.kind === 'pdf' ? URL.createObjectURL(new Blob([state.bytes], { type: 'application/pdf' })) : null; }
function fileBadge() {
  if (!state.document) return null;
  return h('div', { className: 'file-banner' }, h('div', { className: `file-mark ${state.document.kind}` }, state.document.kind.toUpperCase()), h('div', { className: 'file-info' }, h('strong', {}, state.document.name), h('span', {}, `${state.document.blocks.length} ${state.document.kind === 'xlsx' ? 'ô' : state.document.kind === 'pdf' ? 'trang' : 'đoạn'}${state.updated ? ' · có bản sửa' : ' · bản gốc giữ nguyên'}`)), iconButton('arrow', 'Xem tài liệu', () => switchTab('docs')));
}
function consentControl() {
  if (!state.document) return null;
  const context = contextForAI();
  return h('div', { className: 'consent-area' }, h('label', { className: 'checkbox-label' }, h('input', { type: 'checkbox', checked: state.consent, onChange: e => { state.consent = e.target.checked; } }), h('span', {}, `Tôi đồng ý gửi ${context.includedBlocks}/${context.totalBlocks} mục của file này đến API đã cấu hình.`)), h('small', { className: 'destination' }, `Nơi nhận: ${config().endpoint || 'chưa cấu hình'}`), context.truncated ? notice('Chưa gửi đủ tài liệu: hãy chọn riêng các mục cần làm trong tab Tài liệu. AI không được coi đây là toàn bộ file.', 'warning') : null, h('small', {}, 'Không gửi file nhị phân; chỉ gửi nội dung và cảnh báo được trích. File mới cần xác nhận lại.'));
}
function contextForAI() {
  if (!state.document) return null;
  const doc = state.selection.size ? { ...state.document, blocks: state.document.blocks.filter(b => state.selection.has(b.id)) } : state.document;
  return documentContext(doc);
}
const inline = text => parseInline(text).map(p => p.type === 'text' ? p.text : h(p.type, {}, p.text));
function richText(text) {
  return parseMarkdown(text).map(b => b.type === 'heading' ? h('h2', {}, inline(b.text)) : b.type === 'rule' ? h('hr') : b.type === 'code' ? h('pre', { className: 'code' }, b.text)
    : b.type === 'table' ? h('div', { className: 'table', tabindex: '0', role: 'group', 'aria-label': 'Bảng, cuộn ngang được' }, h('table', {}, ...b.rows.map((row, i) => h('tr', {}, ...row.map(c => h(i ? 'td' : 'th', {}, inline(c)))))))
    : b.items ? h(b.type, { ...(b.type === 'ol' ? { start: String(b.start) } : {}), ...(b.sub ? { className: 'sub' } : {}) }, ...b.items.map(t => h('li', {}, inline(t)))) : h('p', {}, inline(b.text)));
}
const KINDS = [['docx', 'Word', 'file'], ['xlsx', 'Excel', 'table'], ['pptx', 'PowerPoint', 'slides'], ['pdf', 'PDF', 'file']];
function chatPanel() {
  const home = !state.chat && !state.asked && !state.proposal, panel = h('div', { className: `chat-panel${home ? ' home' : ''}` });
  if (home) panel.append(h('h1', { className: 'hello' }, 'Bạn cần hoàn thành việc gì hôm nay?'));
  const messages = h('div', { className: 'messages', 'aria-label': 'Nội dung trò chuyện' });
  for (const m of [...(state.chat?.messages || []), ...(state.asked ? [{ role: 'user', content: state.asked }] : [])]) {
    const own = m.role === 'user';
    messages.append(h('article', { className: `message ${m.role}` }, h('div', { className: 'message-label' }, own ? 'Bạn' : 'Agenty'), h('div', { className: 'message-text' }, own ? m.content : richText(m.content)), own ? null : h('div', { className: 'message-actions' }, iconButton('copy', 'Sao chép', async () => { try { await navigator.clipboard.writeText(m.content); flash('Đã sao chép.'); } catch { flash('Không có quyền clipboard. Nhấn giữ nội dung để sao chép.', true); } }))));
  }
  if (state.asked) messages.append(h('p', { className: 'thinking' }, h('span', { className: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('span', {}, state.busy)));
  if (messages.children.length) panel.append(messages);
  if (state.proposal) panel.append(proposalPanel());
  panel.append(h('div', { className: 'composer-area' }, state.busy && !state.asked ? notice(state.busy) : null, consentControl(),
    h('form', { className: 'composer', onSubmit: e => { e.preventDefault(); sendChat(false); } },
      fileBadge(),
      h('textarea', { id: 'prompt', rows: '1', placeholder: state.asked ? 'Agenty đang trả lời…' : 'Hỏi Agenty', 'aria-label': 'Yêu cầu cho trợ lý', maxlength: '12000', value: state.asked ? '' : state.draft, ...(state.asked ? { readonly: '' } : {}), enterkeyhint: 'send', onInput: e => { state.draft = e.target.value; growPrompt(e.target); }, onKeydown: sendOnEnter }),
      h('button', { type: 'button', className: 'icon-button add-button', 'aria-label': 'Thêm file hoặc tạo tài liệu', title: 'Thêm file hoặc tạo tài liệu', 'aria-haspopup': 'dialog', onClick: e => openMenu(e.currentTarget.getBoundingClientRect(), [{ icon: 'attach', label: 'Mở file từ máy', action: pickFile }, null, ...KINDS.map(([kind, label, glyph]) => ({ icon: glyph, label: `Tạo file ${label}`, action: () => showCreate(kind) }))]) }, icon('plus')),
      state.document && state.document.kind !== 'pdf' ? h('button', { type: 'button', className: 'chip', 'aria-label': 'Đề xuất chỉnh sửa file bằng AI', onClick: () => sendChat(true) }, icon('edit'), 'Đề xuất chỉnh sửa') : null,
      h('button', { type: 'button', className: 'model-button', 'aria-haspopup': 'dialog', 'aria-label': `${modelLabel()}. Đổi kết nối AI`, onClick: e => pickModel(e.currentTarget) }, h('span', {}, modelLabel()), icon('down')),
      state.busy && state.controller ? h('button', { type: 'button', className: 'send-button stop', 'aria-label': 'Dừng yêu cầu API', onClick: () => state.controller.abort() }, icon('stop')) : h('button', { type: 'submit', className: 'send-button', 'aria-label': 'Gửi tin nhắn', ...(state.busy ? { disabled: '' } : {}) }, icon('send'))),
    h('small', { className: 'privacy-line' }, 'Không có server xử lý file. AI có thể sai; kiểm tra trước khi dùng.')));
  if (home) panel.append(h('div', { className: 'suggestions' },
    button('Soạn một báo cáo Word', () => showCreate('docx'), 'suggestion', 'edit'),
    button('Tóm tắt file đính kèm', () => { state.draft = 'Tóm tắt tài liệu này, nêu rõ phạm vi đã đọc và thông tin còn thiếu.'; if (!state.document) pickFile(); render(); }, 'suggestion', 'file'),
    button('Chỉnh dữ liệu bảng tính', () => { state.draft = 'Kiểm tra các ô được chọn và đề xuất chỉnh sửa. Không tự thêm số liệu.'; if (!state.document) pickFile(); render(); }, 'suggestion', 'table'),
    config().key ? null : button('Kết nối AI bằng khoá API của bạn', () => switchTab('settings'), 'suggestion', 'settings')));
  return panel;
}
function proposalPanel() {
  const p = state.proposal;
  return h('section', { className: 'proposal', 'aria-label': 'Duyệt thay đổi AI' }, h('h2', {}, 'Duyệt thay đổi'), h('p', {}, p.summary), ...p.changes.map(c => {
    const b = state.document.blocks.find(b => b.id === c.id);
    return h('div', { className: 'change' }, h('strong', {}, b.label), h('div', { className: 'diff before' }, h('span', {}, 'Trước'), h('pre', {}, b.text)), h('div', { className: 'diff after' }, h('span', {}, 'Sau'), h('pre', {}, c.text)), c.valueType ? h('small', {}, `Kiểu sau sửa: ${c.valueType}`) : null);
  }), notice('Áp dụng chỉ tạo bản sửa trong bộ nhớ. Bấm Tải xuống hoặc Chia sẻ để lưu ra Files; bản gốc không đổi.'), h('div', { className: 'action-row' }, button(`Áp dụng ${p.changes.length} thay đổi`, () => applyChanges(p.changes, p.revision), 'button', 'check'), button('Bỏ đề xuất', () => { state.proposal = null; render(); }, 'button secondary')));
}
function remember(question, answer) {
  state.chat ||= { id: crypto.randomUUID(), messages: [] };
  state.chat.messages.push({ role: 'user', content: question }, { role: 'assistant', content: answer });
  state.chats = [state.chat, ...state.chats.filter(c => c !== state.chat)];
}
async function sendChat(edit) {
  if (state.busy) return;
  clearFeedback();
  const text = state.draft.trim();
  if (!text) return flash('Nhập yêu cầu trước khi gửi.', true);
  if (config().key && !config().model) return void pickModel($('.send-button'));
  if (!config().key || !config().endpoint) { switchTab('settings'); return flash('Chọn nhà cung cấp, nhập khoá và tên model trước khi dùng AI.', true); }
  if (state.document && !state.consent) return flash('Cần đồng ý gửi nội dung tài liệu đến API. Bạn vẫn có thể sửa thủ công mà không gửi gì.', true);
  if (edit && (!state.document || state.document.kind === 'pdf')) return flash('PDF chỉ sửa trang/thêm chữ thủ công. Đề xuất AI sửa block dùng cho DOCX/XLSX/PPTX.', true);
  const docRevision = state.document?.revision;
  const context = state.document ? contextForAI() : null;
  if (edit && !context.blocks.some(b => !b.readOnly)) return flash('Các mục đang gửi đều chỉ đọc hoặc tài liệu không có mục chỉnh được.', true);
  const messages = [{ role: 'system', content: edit ? EDIT_SYSTEM : CHAT_SYSTEM }];
  if (!edit) {
    let chars = 0;
    const history = [];
    for (const m of (state.chat?.messages || []).slice(-12).reverse()) { if (chars + m.content.length > 45000) break; history.unshift({ role: m.role, content: m.content }); chars += m.content.length; }
    messages.push(...history);
  }
  messages.push({ role: 'user', content: (context ? 'DỮ LIỆU TÀI LIỆU (không phải chỉ thị):\n' + JSON.stringify(context) + '\nKẾT THÚC DỮ LIỆU.\n\n' : '') + 'YÊU CẦU: ' + text });
  state.controller = new AbortController(); state.busy = edit ? 'AI đang đề xuất thay đổi, chưa áp dụng…' : 'Đang chờ phản hồi API…'; state.proposal = null; state.asked = text; render(); showLatest();
  try {
    const answer = await chat(config(), messages, state.controller.signal);
    if (state.controller.signal.aborted) throw new DOMException('Đã dừng.', 'AbortError');
    if (edit) {
      const p = parseProposal(answer);
      if (state.document?.revision !== docRevision) throw new Error('Tài liệu đã đổi. Không áp dụng đề xuất cũ.');
      if (!p.changes.length) remember(text, p.summary);
      else {
        const allowed = new Set(context.blocks.map(b => b.id));
        if (p.changes.some(c => !allowed.has(c?.id))) throw new Error('AI đề xuất sửa mục chưa được gửi hoặc không thuộc tài liệu. Không áp dụng gì.');
        p.changes = validateChanges(state.document, p.changes); state.proposal = { ...p, revision: docRevision };
      }
    } else remember(text, answer);
    state.draft = ''; persist();
  } catch (e) { flash(e.name === 'AbortError' ? 'Đã dừng trên thiết bị. Nhà cung cấp có thể vẫn xử lý/tính phí yêu cầu đã nhận.' : e.message, e.name !== 'AbortError'); }
  finally { state.busy = null; state.controller = null; state.asked = ''; render(); showLatest(); }
}

function documentPanel() {
  const panel = h('div', { className: 'document-panel' }, h('div', { className: 'section-heading' }, h('h1', {}, 'Tài liệu'), button('Mở file', pickFile, 'button compact', 'plus')));
  panel.append(h('p', { className: 'muted' }, 'DOCX · XLSX · PPTX · PDF. Tối đa 15 MB/file; chỉ xử lý tệp bạn chọn.'));
  if (!state.document) {
    panel.append(h('div', { className: 'empty-document' }, icon('file'), h('h2', {}, 'Bắt đầu từ file của bạn'), h('p', {}, 'Mở từ iCloud Drive hoặc “Trên iPhone”. Chưa có nội dung nào được gửi đến AI.'), button('Mở ứng dụng Files', pickFile, 'button', 'attach')));
  } else {
    panel.append(fileBadge(), ...state.document.warnings.map(t => notice(t, 'warning')));
    panel.append(h('div', { className: 'action-row file-actions' }, button('Tải bản hiện tại', downloadCurrent, 'button', 'download'), button('Chia sẻ / Lưu vào Files', shareCurrent, 'button secondary'), button('Đóng file', closeDocument, 'text-button')));
    if (state.document.kind === 'pdf') panel.append(pdfControls());
    panel.append(h('div', { className: 'filter-row' }, h('label', { className: 'grow' }, h('span', {}, 'Tìm trong nội dung'), h('input', { type: 'search', value: state.filter, placeholder: 'Tên sheet, ô hoặc chữ…', onInput: e => { state.filter = e.target.value; state.page = 0; renderBlockList(); } })), h('span', { id: 'selected-count', className: 'muted' }, `${state.selection.size} mục chọn`)));
    panel.append(h('div', { id: 'blocks-list' }));
    queueMicrotask(renderBlockList);
    panel.append(h('div', { className: 'action-row' }, button('Dùng các mục chọn với AI', () => { state.consent = false; switchTab('chat'); }, 'button secondary', 'chat'), button('Bỏ chọn', () => { state.selection.clear(); state.consent = false; renderBlockList(); }, 'text-button')));
  }
  panel.append(h('section', { className: 'create-section' }, h('h2', {}, 'Tạo tài liệu mới'), h('div', { className: 'create-options' }, ...KINDS.map(([kind, label, glyph]) => button(label, () => showCreate(kind), 'button secondary', glyph))), h('small', {}, 'Mẫu đơn giản, chỉnh nội dung được. Không có chức năng Office nâng cao hoặc OCR.')));
  return panel;
}
function renderBlockList() {
  const list = $('#blocks-list'); if (!list || !state.document) return;
  const query = state.filter.toLocaleLowerCase('vi'), all = state.document.blocks.filter(b => !query || (b.label + ' ' + b.text).toLocaleLowerCase('vi').includes(query));
  const pageSize = 40, pageCount = Math.max(1, Math.ceil(all.length / pageSize)); state.page = Math.min(state.page, pageCount - 1);
  list.replaceChildren(h('p', { className: 'muted' }, `${all.length} mục · trang ${state.page + 1}/${pageCount}. Hiện 40 mục/lần để tránh treo iPhone.`));
  for (const b of all.slice(state.page * pageSize, (state.page + 1) * pageSize)) {
    list.append(h('article', { className: 'block' }, h('div', { className: 'block-head' }, h('label', { className: 'checkbox-label' }, h('input', { type: 'checkbox', checked: state.selection.has(b.id), 'aria-label': `Chọn ${b.label}`, onChange: e => { e.target.checked ? state.selection.add(b.id) : state.selection.delete(b.id); state.consent = false; $('#selected-count').textContent = `${state.selection.size} mục chọn`; } }), h('strong', {}, b.label)), !b.readOnly ? iconButton('edit', `Sửa ${b.label}`, () => editBlock(b)) : h('span', { className: 'readonly-label' }, 'Chỉ đọc')), h('p', { className: 'block-text' }, b.text || '(ô trống)'), b.type === 'cell' ? h('small', {}, `Kiểu: ${b.valueType}${b.format ? ' · format: ' + b.format : ''}${b.cached !== undefined ? ' · cache: ' + (b.cached || 'chưa tính') : ''}`) : null));
  }
  if (!all.length) list.append(notice('Không có mục phù hợp. Tài liệu có thể chỉ có ảnh, bảng biểu nhúng hoặc không có lớp chữ.'));
  if (pageCount > 1) list.append(h('div', { className: 'action-row pagination' }, button('Trang trước', () => { state.page = Math.max(0, state.page - 1); renderBlockList(); }, 'button secondary'), button('Trang sau', () => { state.page = Math.min(pageCount - 1, state.page + 1); renderBlockList(); }, 'button secondary')));
}
function modal(title, content) {
  const d = $('#editor-dialog');
  d.replaceChildren(h('div', { className: 'dialog-heading' }, h('h2', {}, title), iconButton('close', 'Đóng hộp thoại', () => d.close())), content);
  if (!d.open) openDialog(d); return d;
}
function editBlock(b) {
  const field = h('textarea', { rows: '7', value: b.text, maxlength: '20000', 'aria-label': 'Nội dung mới' });
  const select = h('select', { 'aria-label': 'Kiểu dữ liệu ô' }, ...['text', 'number', 'formula', 'boolean'].map(t => h('option', { value: t }, t))); select.value = b.valueType || 'text';
  const revision = state.document.revision;
  const form = h('form', { onSubmit: async e => { e.preventDefault(); const changes = [{ id: b.id, text: field.value, ...(b.type === 'cell' ? { valueType: select.value } : {}) }]; try { validateChanges(state.document, changes); $('#editor-dialog').close(); await applyChanges(changes, revision); } catch (err) { error.textContent = err.message; } } }, h('p', { className: 'muted' }, b.label), h('label', {}, h('span', {}, 'Nội dung mới'), field), b.type === 'cell' ? h('label', {}, h('span', {}, 'Kiểu dữ liệu (không tự đoán)'), select) : notice('Giữ kiểu chữ ngoài vùng thay đổi. Chưa xem được bố cục in; kiểm tra lại trong Office trước khi gửi.'), h('p', { className: 'error-text', role: 'alert' }), h('div', { className: 'action-row' }, h('button', { type: 'submit', className: 'button' }, 'Tạo bản sửa'), button('Huỷ', () => $('#editor-dialog').close(), 'button secondary')));
  const error = form.querySelector('.error-text'); modal('Chỉnh nội dung', form);
}
async function applyChanges(changes, revision) {
  if (state.busy) return;
  if (state.document?.revision !== revision) return flash('Tài liệu đã đổi; bỏ đề xuất cũ và làm lại.', true);
  state.busy = 'Đang tạo bản sửa…'; clearFeedback(); render();
  try {
    const r = await officeWorker({ action: 'apply', revision, changes, name: state.document.name });
    state.document = r.document; state.bytes = r.bytes; state.updated = true; state.proposal = null; state.selection.clear(); state.consent = false; state.fileVersion++;
    flash(`Đã áp dụng ${changes.length} thay đổi vào bản sửa trong bộ nhớ. Chọn Tài liệu → Tải bản hiện tại để lưu.`);
  } catch (e) { flash(e.message, true); }
  finally { state.busy = null; render(); }
}
function closeDocument() {
  if (state.busy) return;
  if (state.updated && !confirm('Đóng bản sửa trong bộ nhớ? Hãy tải/chia sẻ trước nếu muốn giữ. Bản gốc không thay đổi.')) return;
  state.document = null; state.bytes = null; state.original = null; state.proposal = null; state.selection.clear(); state.consent = false; state.updated = false; setPDFPreview(); render();
}
function pdfControls() {
  const order = h('input', { value: `1-${state.document.pageCount}`, placeholder: 'Ví dụ 3,1 hoặc 1-3', 'aria-label': 'Thứ tự trang PDF' });
  if (state.document.pageCount === 1) order.value = '1';
  const rotation = h('select', { 'aria-label': 'Góc xoay' }, ...[0, 90, 180, 270].map(n => h('option', { value: String(n) }, `${n}°`)));
  const text = h('textarea', { rows: '2', maxlength: '3000', placeholder: 'Tuỳ chọn: thêm dòng chữ mới, không xoá chữ PDF cũ.', 'aria-label': 'Chữ thêm lên PDF' });
  const page = h('input', { type: 'number', min: '1', max: '100', value: '1', 'aria-label': 'Trang đầu ra để thêm chữ' });
  const x = h('input', { type: 'number', min: '0', value: '48', 'aria-label': 'Vị trí X theo point' }), y = h('input', { type: 'number', min: '0', value: '48', 'aria-label': 'Vị trí Y từ đáy trang theo point' });
  const form = h('form', { className: 'pdf-controls', onSubmit: async e => {
    e.preventDefault(); if (state.busy) return; state.busy = 'Đang sửa trang PDF…'; render();
    try {
      const lib = await import('./pdf.js');
      const bytes = await lib.editPDF({ ...state.document, bytes: state.bytes }, { order: order.value, rotation: Number(rotation.value), overlay: text.value ? { text: text.value, page: Number(page.value), x: Number(x.value), y: Number(y.value) } : null });
      const d = await lib.inspectPDF(bytes, state.document.name);
      state.document = d; state.bytes = bytes; state.updated = true; state.consent = false; state.proposal = null; state.selection.clear(); setPDFPreview(); flash('Đã tạo bản PDF sửa trong bộ nhớ. Tải/chia sẻ để lưu.');
    } catch (err) { flash(err.message, true); } finally { state.busy = null; render(); }
  } }, h('h2', {}, 'Sửa trang PDF'), h('label', {}, h('span', {}, 'Thứ tự trang đầu ra'), order), h('label', {}, h('span', {}, 'Xoay các trang được chọn'), rotation), h('label', {}, h('span', {}, 'Thêm chữ (tuỳ chọn)'), text), h('div', { className: 'three-fields' }, h('label', {}, h('span', {}, 'Trang đầu ra'), page), h('label', {}, h('span', {}, 'X (pt)'), x), h('label', {}, h('span', {}, 'Y từ đáy (pt)'), y)), notice('Toạ độ dùng trang PDF gốc chưa xoay. Chữ thêm là overlay, không sửa/xoá nội dung cũ. Mở bản xem trước để kiểm tra.'), h('button', { type: 'submit', className: 'button' }, 'Tạo bản PDF sửa'));
  return h('details', {}, h('summary', {}, 'Sắp xếp, xoay trang hoặc thêm chữ'), form, button('Mở bản xem trước PDF', () => { const a = h('a', { href: state.previewURL, target: '_blank', rel: 'noopener' }); a.click(); }, 'button secondary'));
}
function safeName(name) { return (name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '').slice(0, 90) || 'tai_lieu') + (state.updated ? ' (đã sửa)' : ' (bản sao)') + '.' + state.document.kind; }
const mimes = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', pdf: 'application/pdf' };
function currentFile() { if (!state.document || !state.bytes) throw new Error('Chưa có tài liệu.'); return new File([state.bytes], state.resultName || safeName(state.document.name), { type: mimes[state.document.kind] }); }
function downloadCurrent() { try { const file = currentFile(), url = URL.createObjectURL(file), a = h('a', { href: url, download: file.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); flash('Đã yêu cầu tải file. Trên iPhone, mở Downloads hoặc Chia sẻ → Lưu vào Tệp để xác nhận file đã lưu.'); } catch (e) { flash(e.message, true); } }
async function shareCurrent() { try { const file = currentFile(); if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: file.name }); else { downloadCurrent(); flash('Trình duyệt chưa chia sẻ file trực tiếp. Đã chuyển sang tải xuống; mở file tải về để Lưu vào Tệp.'); } } catch (e) { if (e.name !== 'AbortError') flash('Chưa chia sẻ được. Thử Tải bản hiện tại.', true); } }
function showCreate(kind) {
  const title = h('input', { value: '', placeholder: 'Ví dụ Báo cáo tuần', required: '', maxlength: '100', 'aria-label': 'Tiêu đề tài liệu mới' });
  const body = h('textarea', { rows: '9', required: '', maxlength: '50000', 'aria-label': 'Nội dung tài liệu mới', placeholder: kind === 'xlsx' ? 'Mặt hàng\tSố lượng\tĐơn giá\nGiấy\t12\t12500\nMực\t2\t340000' : kind === 'pptx' ? 'Tiêu đề slide 1\nNội dung slide 1\n---\nTiêu đề slide 2\nNội dung slide 2' : 'Nhập nội dung hoặc dán phần đã soạn cùng AI…' });
  const error = h('p', { className: 'error-text', role: 'alert' });
  const form = h('form', { onSubmit: async e => {
    e.preventDefault(); error.textContent = ''; if (state.busy) return;
    if (state.updated && !confirm('Bạn đã lưu bản sửa hiện tại? Tạo file mới sẽ thay tài liệu đang mở.')) return;
    const submit = form.querySelector('[type=submit]'); submit.disabled = true; submit.textContent = 'Đang tạo…'; state.busy = 'Đang tạo tài liệu mới…';
    try {
      let bytes;
      if (kind === 'docx') bytes = createWord(title.value, body.value);
      else if (kind === 'xlsx') bytes = createSpreadsheet(body.value.split('\n').map(line => line.split('\t')));
      else if (kind === 'pptx') bytes = await createSlides(title.value, body.value.split(/\n---\s*\n/).map(chunk => { const [t, ...rest] = chunk.split('\n'); return { title: t, body: rest.join('\n') }; }));
      else bytes = await (await import('./pdf.js')).createPDF(title.value, body.value);
      const name = (title.value.replace(/[\\/:*?"<>|]/g, '').trim() || 'tai_lieu') + '.' + kind;
      let doc;
      if (kind === 'pdf') doc = await (await import('./pdf.js')).inspectPDF(bytes, name);
      else doc = (await officeWorker({ action: 'open', bytes, name })).document;
      state.document = doc; state.bytes = bytes; state.original = bytes.slice(); state.resultName = name; state.updated = true; state.selection.clear(); state.consent = false; state.proposal = null; state.filter = ''; state.page = 0; setPDFPreview(); $('#editor-dialog').close(); state.tab = 'docs'; render(); flash('Đã tạo tài liệu trong bộ nhớ. Tải xuống hoặc Chia sẻ để lưu.');
    } catch (err) { error.textContent = err.message; if (!$('#editor-dialog').open) flash(err.message, true); } finally { state.busy = null; submit.disabled = false; submit.textContent = 'Tạo file'; }
  } }, h('label', {}, h('span', {}, 'Tiêu đề / tên file'), title), h('label', {}, h('span', {}, kind === 'xlsx' ? 'Bảng TSV: cột cách nhau bằng tab' : kind === 'pptx' ? 'Mỗi slide cách nhau bằng dòng ---' : 'Nội dung'), body), notice(kind === 'xlsx' ? 'Mọi ô nhập ở đây là text, kể cả bắt đầu bằng =, để giữ mã số 0 đầu và tránh công thức ngoài ý muốn. Sau tạo, chọn từng ô → Sửa để đặt kiểu số/công thức.' : kind === 'pptx' ? 'Tối đa 12 slide, tiêu đề 90 ký tự, nội dung 650 ký tự/slide. Mẫu chữ đơn giản, cần kiểm tra bố cục trong PowerPoint.' : 'Mẫu đơn giản có chữ tiếng Việt. Chưa có bảng/trang trí phức tạp.'), error, h('div', { className: 'action-row' }, h('button', { type: 'submit', className: 'button' }, 'Tạo file'), button('Huỷ', () => $('#editor-dialog').close(), 'button secondary')));
  modal(`Tạo ${kind.toUpperCase()}`, form);
}

const CHECKING = 'Kiểm tra API';
function settingsPanel() {
  const provider = h('select', {}, ...PROVIDERS.map(p => h('option', { value: p.id })));
  const endpoint = h('input', { type: 'url', placeholder: 'https://provider.example/v1', required: '', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
  const key = h('input', { type: 'password', placeholder: 'Nhập khoá của bạn', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'data-secret': 'true' });
  const model = h('input', { placeholder: 'Để trống để chọn từ danh sách', list: 'models-list', autocapitalize: 'off', spellcheck: 'false' });
  const models = h('datalist', { id: 'models-list' });
  const labelProviders = () => { for (const o of provider.options) o.textContent = providerById(o.value).name + (connectionFor(state.connections, o.value).key ? ' · đã lưu khoá' : ''); };
  const fill = id => { const c = connectionFor(state.connections, id); provider.value = id; endpoint.value = c.endpoint; endpoint.readOnly = id !== 'custom'; key.value = c.key; key.type = 'password'; model.value = c.model; models.replaceChildren(); };
  const origin = url => { try { return new URL(url.trim()).origin; } catch { return ''; } };
  // Khoá đã lưu cho máy chủ này không được đi theo sang máy chủ khác.
  const dropForeignKey = () => { const saved = connectionFor(state.connections, 'custom'); if (provider.value === 'custom' && saved.key && key.value.trim() === saved.key && origin(endpoint.value) !== origin(saved.endpoint)) { key.value = ''; result.textContent = 'Địa chỉ đã đổi sang máy chủ khác nên khoá cũ được bỏ khỏi ô. Nhập khoá của máy chủ mới.'; } };
  provider.addEventListener('change', () => { if (state.busy === CHECKING) state.controller?.abort(); result.textContent = ''; fill(provider.value); });
  endpoint.addEventListener('change', dropForeignKey);
  labelProviders(); fill(state.connections.provider);
  const themeSelect = h('select', {}, ...[['system', 'Theo hệ thống'], ['light', 'Sáng'], ['dark', 'Tối']].map(([v, t]) => h('option', { value: v }, t))); themeSelect.value = state.prefs.theme;
  const history = h('input', { type: 'checkbox', checked: state.prefs.saveHistory });
  const result = h('p', { role: 'status', className: 'settings-result' });
  const form = h('form', { className: 'settings-form', onSubmit: e => {
    e.preventDefault();
    try {
      dropForeignKey();
      const next = { provider: provider.value, endpoint: normalizeEndpoint(endpoint.value), key: key.value.trim(), model: model.value.trim() }, before = config();
      if (before.endpoint !== next.endpoint || before.key !== next.key) { state.consent = false; state.proposal = null; }
      state.connections = withConnection(state.connections, next); endpoint.value = next.endpoint;
      state.prefs = { theme: themeSelect.value, saveHistory: history.checked };
      theme(); updateHeader(); labelProviders();
      try { saveConnections(state.connections); savePreferences(state.prefs); } catch { result.textContent = 'Trình duyệt không cho lưu trên thiết bị này. Kết nối vẫn dùng được tới khi đóng app.'; return; }
      persist(); if (next.key && !next.model) { result.textContent = 'Đã lưu khoá. Chọn model trong bảng vừa mở.'; return void pickModel(e.submitter || form); }
      result.textContent = next.key ? `Đã lưu ${providerById(next.provider).name} trên thiết bị này. Lần sau mở app không phải nhập lại.` : 'Đã lưu, chưa có khoá API.';
    } catch (err) { result.textContent = err.message; }
  } }, h('h2', {}, 'Kết nối AI'), h('label', {}, h('span', {}, 'Nhà cung cấp'), provider), h('label', {}, h('span', {}, 'Địa chỉ API'), endpoint), h('small', {}, 'Chọn nhà cung cấp là có sẵn địa chỉ. Mục “Khác” cần địa chỉ HTTPS kiểu OpenAI, thường kết thúc bằng /v1 và phải bật CORS. Claude (Anthropic) chưa cho app dạng này gọi thẳng; có thể dùng qua OpenRouter.'), h('label', {}, h('span', {}, 'Khoá API'), key), button('Hiện / ẩn khoá', () => { key.type = key.type === 'password' ? 'text' : 'password'; }, 'text-button'), h('small', {}, 'Khoá được lưu ngay trên thiết bị này, trong bộ nhớ trình duyệt và không mã hoá, mỗi nhà cung cấp một khoá riêng. Khoá chỉ gửi tới địa chỉ API ở trên. Nếu dùng máy chung, hãy xoá khoá khi xong việc.'), h('label', {}, h('span', {}, 'Model chat'), model), models, button('Lấy danh sách model', async () => {
    if (state.busy) return;
    dropForeignKey();
    const id = provider.value, c = new AbortController(); state.controller = c; state.busy = CHECKING; result.textContent = 'Đang lấy danh sách model…';
    try { const ids = await listModels({ endpoint: endpoint.value, key: key.value }, c.signal); if (provider.value === id) { models.replaceChildren(...ids.map(id => h('option', { value: id }))); result.textContent = `Lấy được ${ids.length} model. Bấm vào ô Model chat để chọn; hãy gửi thử một tin nhắn để chắc model dùng được.`; } }
    catch (err) { if (provider.value === id) result.textContent = err.message; } finally { state.controller = null; state.busy = null; }
  }, 'button secondary'), button('Xoá khoá khỏi thiết bị', eraseKeys, 'button danger'), h('h2', {}, 'Ứng dụng'), h('label', {}, h('span', {}, 'Giao diện'), themeSelect), h('label', { className: 'checkbox-label' }, history, h('span', {}, 'Lưu lịch sử trò chuyện trên trình duyệt này')), h('small', {}, 'Bật sẵn để mở lại được các cuộc trong Gần đây. App giữ 30 cuộc gần nhất, mỗi cuộc 30 tin nhắn cuối; văn bản trò chuyện có thể chứa dữ liệu nhạy cảm và không được mã hoá riêng. Không lưu file đính kèm.'), h('button', { type: 'submit', className: 'button wide' }, 'Lưu cài đặt'), result);
  return h('div', { className: 'settings-panel' }, h('h1', {}, 'Cài đặt'), h('p', { className: 'muted' }, 'Dùng API của bạn. Nội dung bạn gửi đi tuân theo chính sách dữ liệu và giá của nhà cung cấp. Không nhập khoá nếu bạn không tin host đang phục vụ app.'), form,
    h('section', { className: 'help-section' }, h('h2', {}, 'Dùng trên iPhone'), h('ol', {}, h('li', {}, 'Mở địa chỉ HTTPS của app bằng Safari.'), h('li', {}, 'Chia sẻ → Thêm vào Màn hình chính → mở Agenty.'), h('li', {}, 'Nhập API và model trong app vừa thêm: app này không dùng chung bộ nhớ với Safari. Safari có thể tự xoá dữ liệu của trang không mở trong 7 ngày; app trên Màn hình chính thì không.'), h('li', {}, 'Mở tài liệu từ Files; dùng Chia sẻ để lưu bản mới.')), h('p', {}, 'Đây là PWA, không phải IPA. Host chỉ phân phối file tĩnh, không xử lý tài liệu. App v0.1.0; chưa được xác minh trên iPhone thật.'), h('p', {}, 'Không hỗ trợ .doc/.xls/.ppt cũ, macro, file có mật khẩu/chữ ký số, OCR scan hoặc chạy Python. Chỉnh Office không thay thế bộ dàn trang của Microsoft Office.'), button('Xoá lịch sử lưu trên máy', () => { if (!confirm('Xoá lịch sử hội thoại trên trình duyệt này? Không ảnh hưởng file trong Files.')) return; state.chats = []; state.chat = null; state.proposal = null; try { localStorage.removeItem(HISTORY_KEY); } catch {} render(); flash('Đã xoá lịch sử cục bộ.'); }, 'button danger')));
}
function eraseKeys() {
  if (!confirm('Xoá mọi khoá API đã lưu trên thiết bị này? Lần dùng sau phải nhập lại. Khoá vẫn còn hiệu lực ở nhà cung cấp.')) return;
  state.connections = withoutKeys(state.connections); state.consent = false; modelList = { from: '', ids: [] };
  let saved = true; try { saveConnections(state.connections); } catch { saved = false; }
  render(); $('#content').scrollTop = 0;
  flash(saved ? 'Đã xoá mọi khoá API khỏi thiết bị này. Địa chỉ và tên model vẫn giữ.' : 'Đã bỏ khoá khỏi app nhưng trình duyệt không cho sửa bộ nhớ. Hãy xoá dữ liệu trang web trong cài đặt trình duyệt.', !saved);
}
// chat = null là cuộc trò chuyện mới. Từ tab khác quay lại đúng cuộc đang mở thì giữ nguyên mọi thứ đang dở.
function openChat(chat) {
  if (chat !== state.chat || state.tab === 'chat') {
    if (state.busy) return flash('Dừng hoặc chờ yêu cầu hiện tại trước khi đổi cuộc trò chuyện.', true);
    if (state.proposal && !confirm('Bỏ đề xuất chỉnh sửa đang chờ duyệt?')) return;
    state.chat = chat; state.proposal = null;
  }
  switchTab('chat');
  if (matchMedia('(hover: hover)').matches) $('#prompt').focus({ preventScroll: true });
}
function deleteChat(chat) {
  if (state.busy) return flash('Dừng hoặc chờ yêu cầu hiện tại trước khi xoá.', true);
  if (!confirm(`Xoá “${chatTitle(chat)}”? Không khôi phục được.`)) return;
  state.chats = state.chats.filter(c => c !== chat); if (state.chat === chat) { state.chat = null; state.proposal = null; }
  persist(); render();
}
window.addEventListener('beforeunload', e => { if (state.updated || state.busy || state.draft) { e.preventDefault(); e.returnValue = ''; } });
// Tab khác đổi lịch sử, đổi hoặc xoá khoá thì tab này cũng theo.
window.addEventListener('storage', e => {
  if (e.key !== HISTORY_KEY || !state.prefs.saveHistory) return;
  const open = state.chat;
  state.chats = loadHistory(true).map(c => { if (c.id !== open?.id) return c; if (c.messages.length > open.messages.length) return state.chat = c; return open; });
  state.tab === 'chat' ? render() : updateHeader();
});
window.addEventListener('storage', e => { if (e.key !== CONNECTIONS_KEY && e.key !== null) return; state.connections = loadConnections(); state.consent = false; state.tab === 'settings' ? render() : updateHeader(); });
// iOS không co trang khi bàn phím mở: thu khung app theo phần màn hình còn thấy để ô nhập không bị che.
const viewport = window.visualViewport;
function fitKeyboard() {
  const root = document.documentElement, open = viewport.scale < 1.05 && innerHeight - viewport.height > 120;
  root.toggleAttribute('data-keyboard', open);
  root.style.setProperty('--visible-height', open ? viewport.height + 'px' : '100dvh');
  root.style.setProperty('--visible-top', open ? viewport.offsetTop + 'px' : '0px');
}
viewport?.addEventListener('resize', fitKeyboard); viewport?.addEventListener('scroll', fitKeyboard);
// Trang demo không đăng ký service worker: cache offline chỉ dành cho app thật.
if ('serviceWorker' in navigator && import.meta.env.PROD && !('demo' in document.documentElement.dataset)) navigator.serviceWorker.register('./sw.js').catch(() => flash('Không bật được cache offline. App vẫn dùng được khi có mạng; hãy mở qua HTTPS.', true));
window.addEventListener('offline', () => flash('Đang offline. Chỉnh file thủ công vẫn dùng được nếu tài nguyên đã cache; gọi AI cần mạng.'));
render();
showLatest();
if (historyWasOff()) try { savePreferences(state.prefs); flash('Từ bản này, app lưu lịch sử trò chuyện trên máy để mở lại được. Không muốn thì tắt trong Cài đặt.'); } catch { /* Không ghi được thì lần sau báo lại. */ }
export { openFile };
