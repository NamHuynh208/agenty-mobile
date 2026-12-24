import { createWord, createSpreadsheet } from './office.js';
import { CONNECTIONS_KEY } from './storage.js';

// Bộ nhớ riêng trong RAM: demo không đọc, không ghi khoá và lịch sử của app thật trên cùng địa chỉ.
const saved = new Map([[CONNECTIONS_KEY, JSON.stringify({ provider: 'custom', items: { custom: { endpoint: 'https://demo.invalid/v1', key: 'demo', model: 'AI giả lập' } } })]]);
Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: k => saved.get(k) ?? null, setItem: (k, v) => { saved.set(k, String(v)); }, removeItem: k => { saved.delete(k); } } });

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = new URL(input.url || input, location.href);
  if (url.origin === location.origin) return realFetch(input, init);
  await new Promise((resolve, reject) => { setTimeout(resolve, 900); init.signal?.addEventListener('abort', () => reject(init.signal.reason)); });
  if (url.pathname.endsWith('/models')) return Response.json({ data: [{ id: 'AI giả lập' }] });
  return Response.json({ choices: [{ message: { content: answer(JSON.parse(init.body).messages) } }] });
};

const fixes = [['trứơc', 'trước'], ['gel ,chiếm', 'gel, chiếm'], ['6300000', '6630000']];
function answer(messages) {
  const last = messages.at(-1).content, request = last.slice(last.lastIndexOf('YÊU CẦU: ') + 9);
  const data = last.match(/\(không phải chỉ thị\):\n(.*)\nKẾT THÚC DỮ LIỆU\./s), file = data && JSON.parse(data[1]);
  if (messages[0].content.includes('"changes"')) {
    const swap = request.match(/(?:đổi|thay)\s+["“]?(.+?)["”]?\s+(?:thành|bằng)\s+["“]?(.+?)["”]?[.\s]*$/i), rules = swap ? [[swap[1], swap[2]]] : fixes;
    const changes = file.blocks.filter(b => !b.readOnly).map(b => ({ id: b.id, text: rules.reduce((t, [from, to]) => t.replaceAll(from, to), b.text), old: b.text, ...(b.valueType ? { valueType: b.valueType } : {}) })).filter(c => c.text !== c.old).map(({ old, ...c }) => c);
    return JSON.stringify({ summary: changes.length ? `Tìm thấy ${changes.length} chỗ cần sửa, phần còn lại giữ nguyên.` : 'Không tìm thấy chỗ cần sửa. AI giả lập chỉ biết lỗi trong hai file mẫu và yêu cầu dạng “Đổi A thành B”.', changes });
  }
  if (file) return `“${file.name}” có ${file.totalBlocks} mục, đã đọc ${file.includedBlocks} mục. Các mục đầu:\n\n${file.blocks.slice(0, 5).map(b => `• ${b.label}: ${b.text}`).join('\n')}\n\nBấm “Đề xuất chỉnh sửa” để xem AI tìm lỗi và cho bạn duyệt từng chỗ trước khi áp dụng.\n\n(Câu trả lời giả lập trong bản demo.)`;
  if (/báo cáo|soạn|viết|email|thư/i.test(request)) return 'Đây là một dàn ý ngắn:\n\n1. Kết quả chính trong tuần\n2. Việc chưa xong và lý do\n3. Kế hoạch tuần tới, người phụ trách\n4. Điều cần hỗ trợ\n\nVào Tài liệu → Word, dán nội dung vào là có file .docx tải về được ngay trên máy.\n\n(Câu trả lời giả lập trong bản demo.)';
  return 'Chào bạn! Mình giúp soạn nội dung, đọc và sửa file Word, Excel, PowerPoint, PDF ngay trên điện thoại. Thử mở một file mẫu ở thanh phía trên, rồi bấm “Đề xuất chỉnh sửa”.\n\n(Câu trả lời giả lập. Bản thật dùng khoá API của bạn.)';
}

const samples = {
  word: () => new File([createWord('Báo cáo tuần 50 – Cửa hàng An Nhiên', 'Người lập: Trần Minh Khôi\nDoanh thu tuần đạt 48.500.000 đồng, tăng 12% so với tuần trứơc.\nKhách mua nhiều nhất là sổ tay và bút gel ,chiếm 61% số đơn.\nGiao hàng khu vực quận 7 chậm trung bình một ngày.\nTuần tới thêm một ca giao buổi chiều và nhập thêm 200 sổ tay.')], 'Bao_cao_tuan_50.docx'),
  excel: () => new File([createSpreadsheet([['Mặt hàng', 'Số lượng', 'Đơn giá', 'Thành tiền'], ['Sổ tay A5', 120, 45000, 5400000], ['Bút gel', 340, 12000, 4080000], ['Giấy A4', 85, 78000, 6300000]])], 'Ban_hang_tuan_50.xlsx'),
};

const { openFile } = await import('./app.js');
const bar = document.createElement('aside');
bar.className = 'demo-bar'; bar.setAttribute('aria-label', 'Bản demo');
bar.innerHTML = '<span><strong>Bản demo.</strong> AI giả lập, dữ liệu mẫu, không gửi đi đâu.</span><button type="button" data-sample="word">Word mẫu</button><button type="button" data-sample="excel">Excel mẫu</button><a href="./">Mở app thật</a><a href="https://github.com/NamHuynh208/agenty-mobile" target="_blank" rel="noopener">Mã nguồn</a>';
bar.addEventListener('click', e => { const kind = e.target.dataset.sample; if (kind) openFile(samples[kind]()); });
document.querySelector('.stage').prepend(bar);
// Người xem demo thường không có sẵn file: lần đính kèm đầu tiên mở file mẫu, các lần sau mở bộ chọn file.
let wantsExcel = false;
document.addEventListener('click', e => { if (e.target.closest?.('.suggestion')) wantsExcel = e.target.closest('.suggestion').textContent.includes('bảng tính'); }, true);
document.querySelector('#file-input').addEventListener('click', e => { e.preventDefault(); openFile(samples[wantsExcel ? 'excel' : 'word']()); }, { once: true });
