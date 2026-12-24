import { test, expect } from '@playwright/test';

const KEYS = { openai: 'fake_openai_key', groq: 'fake_groq_key', custom: 'fake_custom_key' };
async function open(page, name) {
  await page.getByRole('button', { name: 'Mở menu', exact: true }).click();
  await page.getByRole('navigation').getByRole('button', { name, exact: true }).click();
}
async function connect(page, provider, key, address) {
  await page.getByRole('combobox', { name: 'Nhà cung cấp', exact: true }).selectOption(provider);
  if (address) await page.getByLabel('Địa chỉ API', { exact: true }).fill(address);
  await page.getByLabel('Khoá API', { exact: true }).fill(key);
  await page.getByLabel('Model chat').fill(`model-${provider}`);
  await page.getByRole('button', { name: 'Lưu cài đặt', exact: true }).click();
  await expect(page.locator('.settings-result')).toContainText('Đã lưu');
}
async function ask(page, text) {
  await page.getByLabel('Yêu cầu cho trợ lý').fill(text);
  await page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
  await expect(page.locator('.message.assistant').last()).toContainText('OK');
}
// Chặn mọi request ra ngoài và ghi lại khoá nào đi tới đâu.
async function record(page) {
  const sent = [];
  await page.route(url => url.hostname !== '127.0.0.1', route => {
    const r = route.request(); if (r.method() !== 'OPTIONS') sent.push([new URL(r.url()).hostname, r.headers().authorization]);
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,content-type' }, body: JSON.stringify({ choices: [{ message: { content: 'OK' } }], data: [{ id: 'm1' }] }) });
  });
  return sent;
}

test('saved connection works after reopening, erasing removes every key', async ({ page, context }) => {
  const sent = await record(page);
  await page.goto('/'); await open(page, 'Cài đặt');
  await expect(page.getByText('Khoá được lưu ngay trên thiết bị này')).toBeVisible();
  await connect(page, 'openai', KEYS.openai); await connect(page, 'groq', KEYS.groq);
  await page.reload();
  await expect(page.locator('#api-status')).toContainText('model-groq');
  await ask(page, 'Xin chào');
  expect(sent).toEqual([['api.groq.com', `Bearer ${KEYS.groq}`]]);
  const other = await context.newPage(); await other.goto('/');
  await expect(other.locator('#api-status')).toContainText('model-groq');
  await open(page, 'Cài đặt');
  page.once('dialog', d => d.dismiss());
  await page.getByRole('button', { name: 'Xoá khoá khỏi thiết bị', exact: true }).click();
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).toContain(KEYS.groq);
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Xoá khoá khỏi thiết bị', exact: true }).click();
  await expect(page.locator('#feedback')).toContainText('Đã xoá mọi khoá');
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain('fake_');
  await expect(page.locator('#api-status')).toContainText('Thêm API');
  await expect(other.locator('#api-status')).toContainText('Thêm API');
  await page.reload(); await expect(page.locator('#api-status')).toContainText('Thêm API');
});
test('switching provider never carries a key to another server', async ({ page }) => {
  const sent = await record(page), address = page.getByLabel('Địa chỉ API', { exact: true }), key = page.getByLabel('Khoá API', { exact: true });
  await page.goto('/'); await open(page, 'Cài đặt');
  await connect(page, 'openai', KEYS.openai);
  await page.getByRole('combobox', { name: 'Nhà cung cấp', exact: true }).selectOption('groq');
  await expect(address).toHaveValue('https://api.groq.com/openai/v1'); await expect(address).toHaveAttribute('readonly', '');
  await expect(key).toHaveValue('');
  await page.getByRole('button', { name: 'Lấy danh sách model', exact: true }).click();
  await expect(page.locator('.settings-result')).toContainText('Chưa nhập khoá'); expect(sent).toEqual([]);
  await connect(page, 'groq', KEYS.groq); await connect(page, 'custom', KEYS.custom, 'https://one.example/v1');
  await page.getByRole('combobox', { name: 'Nhà cung cấp', exact: true }).selectOption('openai');
  await expect(key).toHaveValue(KEYS.openai);
  await page.getByRole('button', { name: 'Lấy danh sách model', exact: true }).click();
  await expect(page.locator('.settings-result')).toContainText('Lấy được 1 model');
  await page.getByRole('combobox', { name: 'Nhà cung cấp', exact: true }).selectOption('custom');
  await address.fill('https://one.example/other/v1'); await address.blur(); await expect(key).toHaveValue(KEYS.custom);
  await address.fill('https://two.example/v1'); await address.blur(); await expect(key).toHaveValue('');
  await page.getByRole('button', { name: 'Lưu cài đặt', exact: true }).click();
  expect(sent).toEqual([['api.openai.com', `Bearer ${KEYS.openai}`]]);
  expect(await page.evaluate(() => JSON.parse(localStorage['agenty-mobile-connections-v1']).items.custom.key)).toBe('');
});
test('settings saved by the previous version are kept', async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.length) { localStorage['agenty-mobile-preferences-v1'] = JSON.stringify({ endpoint: 'https://mine.example/v1', model: 'my-model', theme: 'dark', saveHistory: true }); localStorage['agenty-mobile-chat-v1'] = JSON.stringify([{ role: 'user', content: 'Câu hỏi cũ' }, { role: 'assistant', content: 'Trả lời cũ' }]); } });
  await page.goto('/');
  await expect(page.locator('.message.assistant')).toContainText('Trả lời cũ');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await open(page, 'Cài đặt');
  await expect(page.getByRole('combobox', { name: 'Nhà cung cấp', exact: true })).toHaveValue('custom');
  await expect(page.getByLabel('Địa chỉ API', { exact: true })).toHaveValue('https://mine.example/v1');
  await expect(page.getByLabel('Model chat')).toHaveValue('my-model');
});
test('demo runs without a key, calls no outside server and leaves the real app alone', async ({ page }) => {
  const outside = [], errors = [];
  page.on('request', r => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && u.hostname !== '127.0.0.1') outside.push(r.url()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('agenty-mobile-connections-v1', '{"provider":"openai","items":{"openai":{"key":"REAL_KEY","model":"real-model"}}}'));
  await page.goto('/demo');
  await expect(page.getByText('Bản demo.', { exact: true })).toBeVisible();
  await expect(page.locator('#api-status')).toContainText('AI giả lập');
  await page.getByLabel('Yêu cầu cho trợ lý').fill('Chào bạn');
  await page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
  await expect(page.locator('.thinking')).toBeVisible();
  await expect(page.locator('.message.assistant')).toContainText('giả lập');
  await page.getByRole('button', { name: 'Excel mẫu', exact: true }).click();
  await page.getByRole('checkbox', { name: /Tôi đồng ý gửi/ }).check();
  await page.getByLabel('Yêu cầu cho trợ lý').fill('Kiểm tra bảng này');
  await page.getByRole('button', { name: 'Đề xuất chỉnh sửa file bằng AI', exact: true }).click();
  await expect(page.locator('.diff.after')).toContainText('6630000');
  await page.getByRole('button', { name: 'Áp dụng 1 thay đổi', exact: true }).click();
  await expect(page.locator('.file-info').first()).toContainText('có bản sửa');
  page.on('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Word mẫu', exact: true }).click();
  await expect(page.locator('.file-info').first()).toContainText('Bao_cao_tuan_50.docx');
  await open(page, 'Cài đặt');
  await page.getByRole('button', { name: 'Lưu cài đặt', exact: true }).click();
  await page.getByRole('button', { name: 'Xoá khoá khỏi thiết bị', exact: true }).click();
  await expect(page.locator('#api-status')).toContainText('Thêm API');
  // Bộ nhớ thật xem qua iframe cùng địa chỉ, vì trang demo đã thay localStorage của nó.
  const real = await page.evaluate(() => { const f = document.body.appendChild(document.createElement('iframe')); return { ...f.contentWindow.localStorage }; });
  expect(Object.keys(real)).toEqual(['agenty-mobile-connections-v1']); expect(real['agenty-mobile-connections-v1']).toContain('REAL_KEY');
  expect(outside).toEqual([]);
  // Kể cả khi mã giả lập bị vượt qua, CSP vẫn chặn.
  const blocked = await page.evaluate(() => new Promise(r => { const x = new XMLHttpRequest(); x.open('GET', 'https://api.openai.com/v1/models'); x.onerror = () => r(true); x.onload = () => r(false); try { x.send(); } catch { r(true); } }));
  expect(blocked).toBe(true); expect(errors).toEqual([]);
});
test('app shell shrinks above the on-screen keyboard', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => { Object.defineProperty(visualViewport, 'height', { configurable: true, value: innerHeight - 300 }); visualViewport.dispatchEvent(new Event('resize')); });
  const send = await page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).boundingBox();
  expect(send.y + send.height).toBeLessThanOrEqual(page.viewportSize().height - 300);
  expect(await page.evaluate(() => { delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')); return document.querySelector('#app').offsetHeight === innerHeight; })).toBe(true);
});
test('connection menu switches between saved providers and sends only that key', async ({ page }) => {
  const sent = await record(page);
  await page.goto('/'); await open(page, 'Cài đặt');
  await connect(page, 'openai', KEYS.openai); await connect(page, 'groq', KEYS.groq); await open(page, 'Cuộc trò chuyện mới');
  await page.locator('#api-status').click();
  await expect(page.locator('#menu button[aria-current=true]')).toContainText('model-groq');
  await page.locator('#menu').getByRole('button', { name: /model-openai/ }).click();
  expect(sent.splice(0)).toEqual([['api.groq.com', `Bearer ${KEYS.groq}`]]);
  await expect(page.locator('#api-status')).toContainText('model-openai');
  await ask(page, 'Xin chào'); expect(sent).toEqual([['api.openai.com', `Bearer ${KEYS.openai}`]]);
  await page.reload(); await expect(page.locator('#api-status')).toContainText('model-openai');
  await page.getByRole('button', { name: 'Thêm file hoặc tạo tài liệu', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo file Excel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tạo XLSX', exact: true })).toBeVisible();
});
test('formatted answers render as elements, never as HTML', async ({ page }) => {
  await page.goto('/demo');
  await page.evaluate(() => { window.fetch = async () => Response.json({ choices: [{ message: { content: '**Kết quả:** tốt\n\n- một\n- <img src=x onerror="window.evil=1">\n\n| A | B |\n|---|---|\n| 1 | 2 |' } }] }); });
  await page.getByLabel('Yêu cầu cho trợ lý').fill('Dòng một\n**không đổi**');
  await page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click();
  const answer = page.locator('.message.assistant');
  await expect(answer.locator('strong')).toHaveText('Kết quả:'); await expect(answer.locator('li')).toHaveCount(2);
  await expect(answer.locator('td')).toHaveText(['1', '2']); await expect(answer.locator('.message-text img')).toHaveCount(0);
  await expect(page.locator('.message.user .message-text')).toHaveText('Dòng một\n**không đổi**');
  expect(await page.evaluate(() => window.evil)).toBeUndefined();
});
test('model menu fills itself from the saved key and picks a model', async ({ page }) => {
  const sent = await record(page);
  await page.goto('/'); await open(page, 'Cài đặt');
  await page.getByRole('combobox', { name: 'Nhà cung cấp', exact: true }).selectOption('openai');
  await page.getByLabel('Khoá API', { exact: true }).fill(KEYS.openai);
  await page.getByRole('button', { name: 'Lưu cài đặt', exact: true }).click();
  await page.locator('#menu').getByRole('button', { name: 'm1', exact: true }).click();
  await expect(page.getByLabel('Model chat')).toHaveValue('m1'); await expect(page.locator('#api-status')).toContainText('m1');
  await page.locator('#api-status').click();
  await expect(page.locator('#menu button[aria-current=true]')).toHaveText('m1');
  expect(sent).toEqual([['api.openai.com', `Bearer ${KEYS.openai}`]]);
});
test('new chat keeps earlier chats in the list, where they reopen and can be deleted', async ({ page }) => {
  await page.goto('/demo');
  const nav = page.getByRole('navigation'), menu = page.getByRole('button', { name: 'Mở menu', exact: true }), fresh = nav.getByRole('button', { name: 'Cuộc trò chuyện mới', exact: true });
  const say = async text => { await page.getByLabel('Yêu cầu cho trợ lý').fill(text); await page.getByRole('button', { name: 'Gửi tin nhắn', exact: true }).click(); await expect(page.locator('.message.assistant')).toHaveCount(1); };
  await say('Câu thứ nhất'); await menu.click();
  await expect(fresh).toHaveAttribute('aria-current', 'false');
  await expect(nav.getByRole('button', { name: 'Câu thứ nhất', exact: true })).toHaveAttribute('aria-current', 'page');
  await fresh.click(); await expect(page.locator('.home')).toBeVisible();
  await menu.click(); await expect(fresh).toHaveAttribute('aria-current', 'page'); await expect(nav.locator('[aria-current=page]')).toHaveCount(1); await fresh.click();
  await say('Câu thứ hai'); await menu.click();
  await nav.getByRole('button', { name: 'Câu thứ nhất', exact: true }).click();
  await expect(page.locator('.message.user')).toHaveText(/Câu thứ nhất/); await expect(page.locator('.message.user')).toHaveCount(1);
  page.on('dialog', d => d.accept());
  await menu.click(); await nav.getByRole('button', { name: 'Tuỳ chọn cho “Câu thứ nhất”', exact: true }).click();
  await page.getByRole('button', { name: 'Xoá cuộc trò chuyện', exact: true }).click();
  await expect(nav.getByRole('button', { name: 'Câu thứ nhất', exact: true })).toHaveCount(0);
  await expect(nav.getByRole('button', { name: 'Câu thứ hai', exact: true })).toBeVisible();
});
test('chats survive a reload by default, and turning history off removes them', async ({ page }) => {
  await record(page);
  await page.addInitScript(() => { if (!localStorage.length) { localStorage['agenty-mobile-preferences-v1'] = '{"theme":"system","saveHistory":false}'; localStorage['agenty-mobile-connections-v1'] = '{"provider":"openai","items":{"openai":{"key":"fake","model":"m1"}}}'; } });
  await page.goto('/'); await expect(page.locator('#feedback')).toContainText('app lưu lịch sử trò chuyện');
  await ask(page, 'Câu cần giữ'); await page.reload();
  await expect(page.locator('.message.user')).toContainText('Câu cần giữ'); await expect(page.locator('#feedback')).toBeEmpty();
  await open(page, 'Cài đặt'); const keep = page.getByRole('checkbox', { name: 'Lưu lịch sử trò chuyện trên trình duyệt này' });
  await expect(keep).toBeChecked(); await keep.uncheck();
  await page.getByRole('button', { name: 'Lưu cài đặt', exact: true }).click(); await expect(page.locator('.settings-result')).toContainText('Đã lưu');
  expect(await page.evaluate(() => localStorage['agenty-mobile-chat-v1'])).toBeUndefined();
  await page.reload(); await expect(page.locator('.home')).toBeVisible();
});
