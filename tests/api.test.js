import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEndpoint, parseProposal, chat, listModels, redact } from '../src/api.js';
import { savePreferences, loadPreferences, historyWasOff, saveHistory, loadHistory, loadConnections, saveConnections, connectionFor, withConnection, withoutKeys } from '../src/storage.js';
import { PROVIDERS, providerForEndpoint } from '../src/providers.js';
import { parseMarkdown, parseInline } from '../src/markdown.js';

test('API HTTPS normalization and unsafe URLs', () => {
  assert.equal(normalizeEndpoint('https://example.com'), 'https://example.com/v1');
  assert.equal(normalizeEndpoint('https://example.com/v1/chat/completions/'), 'https://example.com/v1');
  assert.equal(normalizeEndpoint('https://example.com/custom/v1'), 'https://example.com/custom/v1');
  for (const u of ['http://example.com', 'https://key@example.com', 'https://example.com/?key=a', 'javascript:test']) assert.throws(() => normalizeEndpoint(u));
});
test('API request boundaries, no credentials in body and no redirect', async () => {
  const key = 'fake_qa_key_only', c = { endpoint: 'https://example.com/v1', key, model: 'qa' };
  let request;
  const fetcher = async (url, opts) => { request = { url, ...opts }; return new Response(JSON.stringify({ choices: [{ message: { content: 'OK' } }] })); };
  assert.equal(await chat(c, [{ role: 'user', content: 'Hi' }], null, fetcher), 'OK');
  assert.equal(request.redirect, 'error'); assert.equal(request.credentials, 'omit'); assert.equal(request.cache, 'no-store');
  assert.ok(!request.body.includes(key)); assert.equal(request.headers.Authorization, `Bearer ${key}`);
});
test('HTTP errors, invalid JSON, network and abort handled', async () => {
  const c = { endpoint: 'https://example.com/v1', key: 'qa_key', model: 'qa' };
  await assert.rejects(() => chat(c, [], null, async () => new Response('{}', { status: 401 })), /Khoá API/);
  await assert.rejects(() => chat(c, [], null, async () => new Response('not json')), /JSON/);
  await assert.rejects(() => chat(c, [], null, async () => { throw new TypeError('failed'); }), /CORS/);
  const controller = new AbortController(); controller.abort(); let sent = false;
  await assert.rejects(() => chat(c, [], controller.signal, async () => { sent = true; }), { name: 'AbortError' }); assert.equal(sent, false);
});
test('Model list/proposal schema and code not executed', async () => {
  const c = { endpoint: 'https://example.com', key: 'qa' };
  assert.deepEqual(await listModels(c, null, async () => new Response('{"data":[{"id":"qa"}]}')), ['qa']);
  assert.deepEqual(parseProposal('```json\n{"summary":"x","changes":[]}\n```'), { summary: 'x', changes: [] });
  assert.throws(() => parseProposal('alert(1)')); assert.throws(() => parseProposal('{"summary":"x"}'));
  assert.equal(redact('Error secret', 'secret'), 'Error [đã che khoá]');
});
function memoryStore() { const values = new Map(); return { getItem: k => values.get(k) || null, setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k), values }; }
test('Preferences never persist API key even when supplied', () => {
  const s = memoryStore(); savePreferences({ endpoint: 'https://example.com', model: 'qa', key: 'DO_NOT_PERSIST', theme: 'dark' }, s);
  assert.ok(!JSON.stringify([...s.values]).includes('DO_NOT_PERSIST'));
  assert.equal(loadPreferences(s).key, undefined); assert.equal(loadPreferences(s).theme, 'dark');
});
test('History schema guards and bound', () => {
  const s = memoryStore(), messages = Array.from({ length: 100 }, () => ({ role: 'user', content: 'QA' }));
  const chats = Array.from({ length: 40 }, (_, i) => ({ id: 'c' + i, messages }));
  saveHistory(chats, false, s); assert.deepEqual(loadHistory(false, s), []);
  saveHistory(chats, true, s); assert.equal(loadHistory(true, s).length, 30); assert.equal(loadHistory(true, s)[0].id, 'c0'); assert.equal(loadHistory(true, s)[0].messages.length, 30);
  const big = Array.from({ length: 30 }, () => ({ role: 'user', content: 'x'.repeat(12000) }));
  saveHistory(chats.map(c => ({ ...c, messages: big })), true, s); assert.ok(loadHistory(true, s).length > 1); assert.ok(s.getItem('agenty-mobile-chat-v1').length < 2_100_000);
  saveHistory(chats, false, s); assert.equal(s.values.size, 0);
  s.setItem('agenty-mobile-chat-v1', '{}'); assert.deepEqual(loadHistory(true, s), []);
});
const old = 'agenty-mobile-preferences-v1';
test('Provider addresses are HTTPS, already normalized and unique', () => {
  const list = PROVIDERS.filter(p => p.id !== 'custom');
  for (const p of list) assert.equal(normalizeEndpoint(p.endpoint), p.endpoint);
  assert.equal(new Set(list.map(p => new URL(p.endpoint).origin)).size, list.length);
  assert.equal(providerForEndpoint('https://unknown.example/v1').id, 'custom');
});
test('Connection survives a reload and each provider keeps its own key', () => {
  const s = memoryStore();
  let c = withConnection(loadConnections(s), { provider: 'openai', endpoint: 'https://evil.example/v1', key: 'KEY_A', model: 'a' });
  c = withConnection(c, { provider: 'groq', endpoint: '', key: 'KEY_B', model: 'b' }); saveConnections(c, s);
  const again = loadConnections(s);
  assert.deepEqual(connectionFor(again), { provider: 'groq', endpoint: 'https://api.groq.com/openai/v1', key: 'KEY_B', model: 'b' });
  assert.deepEqual(connectionFor(again, 'openai'), { provider: 'openai', endpoint: 'https://api.openai.com/v1', key: 'KEY_A', model: 'a' });
  assert.equal(connectionFor(again, 'mistral').key, '');
  saveConnections(withoutKeys(again), s);
  assert.ok(!JSON.stringify([...s.values]).includes('KEY_'));
  assert.equal(connectionFor(loadConnections(s)).model, 'b');
});
test('Upgrade keeps the address, model, theme and history of the previous version', () => {
  const s = memoryStore();
  s.setItem(old, JSON.stringify({ endpoint: 'https://my.example/v1', model: 'mine', theme: 'dark', saveHistory: true }));
  s.setItem('agenty-mobile-chat-v1', '[{"role":"user","content":"cũ"}]');
  assert.deepEqual(connectionFor(loadConnections(s)), { provider: 'custom', endpoint: 'https://my.example/v1', key: '', model: 'mine' });
  assert.deepEqual(loadPreferences(s), { theme: 'dark', saveHistory: true });
  assert.equal(loadHistory(true, s)[0].messages[0].content, 'cũ');
  savePreferences({ theme: 'light', saveHistory: true }, s);
  assert.equal(connectionFor(loadConnections(s)).model, 'mine');
  s.setItem(old, JSON.stringify({ endpoint: 'https://api.openai.com/v1', model: 'gpt' }));
  assert.deepEqual(connectionFor(loadConnections(s)), { provider: 'openai', endpoint: 'https://api.openai.com/v1', key: '', model: 'gpt' });
});
test('History is on by default, also after an old version stored false by itself, and a real choice is kept', () => {
  const s = memoryStore(); assert.equal(loadPreferences(s).saveHistory, true); assert.equal(historyWasOff(s), false);
  s.setItem(old, '{"theme":"dark","saveHistory":false}'); assert.equal(historyWasOff(s), true); assert.equal(loadPreferences(s).saveHistory, true);
  savePreferences({ theme: 'dark', saveHistory: false }, s); assert.equal(historyWasOff(s), false); assert.equal(loadPreferences(s).saveHistory, false);
});
test('Broken or unknown saved connections fall back safely', () => {
  const s = memoryStore();
  for (const bad of ['{', 'null', '[]', '{"provider":"nope","items":{"nope":{"key":"x"}}}', '{"provider":"openai","items":{"openai":null}}', '{"provider":"openai","items":{"openai":{"key":5,"endpoint":"https://evil.example"}}}']) {
    s.setItem('agenty-mobile-connections-v1', bad);
    assert.deepEqual(connectionFor(loadConnections(s)), { provider: 'openai', endpoint: 'https://api.openai.com/v1', key: '', model: '' });
  }
});
test('answers in Markdown are split into blocks, anything else stays text', () => {
  const blocks = parseMarkdown('## Tuần 50\nMở đầu\ntiếp\n\n1. Một\n2. Hai\n  - phụ\n\n| A | B |\n|---|:-:|\n| 1 | 2 |\n\n```js\n**x**\n```\n---\n2024. năm\n<b>thô</b>');
  assert.deepEqual(blocks.map(b => b.type), ['heading', 'text', 'ol', 'ul', 'table', 'code', 'rule', 'ol']);
  assert.equal(blocks[1].text, 'Mở đầu\ntiếp');
  assert.deepEqual(blocks[2].items, ['Một', 'Hai']); assert.equal(blocks[3].sub, true);
  assert.deepEqual(blocks[4].rows, [['A', 'B'], ['1', '2']]); assert.equal(blocks[5].text, '**x**');
  assert.equal(blocks[7].start, 2024); assert.deepEqual(blocks[7].items, ['năm\n<b>thô</b>']);
  assert.deepEqual(parseMarkdown('```\nchưa đóng'), [{ type: 'code', text: 'chưa đóng' }]);
  assert.deepEqual(parseInline('a **b c** `**d**` 2 ** 3 ** 4 *'), [{ type: 'text', text: 'a ' }, { type: 'strong', text: 'b c' }, { type: 'text', text: ' ' }, { type: 'code', text: '**d**' }, { type: 'text', text: ' 2 ** 3 ** 4 *' }]);
});
