// Đọc phần Markdown mà AI hay trả về. Chỉ trả dữ liệu, không tạo HTML, nên nội dung lạ luôn hiện ra như chữ thường.
// shortcut: chưa có chữ nghiêng, liên kết và danh sách lồng quá một cấp; đổi sang thư viện khi thật sự cần.
export function parseInline(text) {
  return text.split(/(`[^`\n]+`|\*\*(?=\S)[^\n]+?\*\*)/).filter(Boolean).map(s =>
    s.length > 2 && s.startsWith('`') && s.endsWith('`') ? { type: 'code', text: s.slice(1, -1) }
      : s.length > 4 && s.startsWith('**') && s.endsWith('**') ? { type: 'strong', text: s.slice(2, -2) } : { type: 'text', text: s });
}
const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
export function parseMarkdown(source) {
  const lines = source.replace(/\r\n?/g, '\n').split('\n'), blocks = [];
  let open = null; // đoạn văn hoặc danh sách còn đang nối thêm dòng
  const add = block => { blocks.push(block); return block; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]; let m;
    if (/^\s*```/.test(line)) {
      const code = []; while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      add({ type: 'code', text: code.join('\n') }); open = null;
    } else if (!line.trim()) open = null;
    else if ((m = line.match(/^#{1,6}\s+(.+?)\s*#*$/))) { add({ type: 'heading', text: m[1] }); open = null; }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { add({ type: 'rule' }); open = null; }
    else if (/^\s*\|.*\|\s*$/.test(line) && /^\s*\|[\s:|-]*-[\s:|-]*\|\s*$/.test(lines[i + 1] || '')) {
      const rows = [cells(line)]; i++;
      while (/^\s*\|.*\|\s*$/.test(lines[i + 1] || '')) rows.push(cells(lines[++i]));
      add({ type: 'table', rows }); open = null;
    } else if ((m = line.match(/^(\s*)(?:[-*•]|(\d{1,9})[.)])\s+(.+)$/))) {
      const type = m[2] ? 'ol' : 'ul', sub = m[1].length > 1;
      if (open?.type !== type || open.sub !== sub) open = add({ type, sub, start: Number(m[2] || 1), items: [] });
      open.items.push(m[3]);
    } else if (open?.items) open.items[open.items.length - 1] += '\n' + line.trim();
    else if (open) open.text += '\n' + line;
    else open = add({ type: 'text', text: line });
  }
  return blocks;
}
