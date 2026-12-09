const TEX_ESCAPES = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  '%': '\\%',
  '$': '\\$',
  '#': '\\#',
  '&': '\\&',
  '_': '\\_'
};

export function escapeTableText(value) {
  return Array.from(String(value ?? '')).map(char => TEX_ESCAPES[char] ?? char).join('');
}

export function buildLatexTable({ rows, columns, cells, alignments, header = true, caption = '', label = '', floating = true }) {
  rows = Math.max(1, Math.min(30, Number(rows) || 1));
  columns = Math.max(1, Math.min(12, Number(columns) || 1));
  const safeLabel = String(label).trim().replace(/[^A-Za-z0-9:._-]+/g, '-');
  const lines = [];
  const needsFloat = floating || String(caption).trim() || safeLabel;
  if (needsFloat) lines.push('\\begin{table}[htbp]', '\\centering');
  const cols = Array.from({ length: columns }, (_, c) => ['l', 'c', 'r'].includes(alignments?.[c]) ? alignments[c] : 'c');
  lines.push(`\\begin{tabular}{|${cols.join('|')}|}`, '\\hline');
  for (let r = 0; r < rows; r++) {
    const row = Array.from({ length: columns }, (_, c) => escapeTableText(cells?.[r]?.[c] ?? ''));
    if (header && r === 0) for (let c = 0; c < columns; c++) row[c] = `\\textbf{${row[c]}}`;
    lines.push(row.join(' & ') + ' \\\\');
    lines.push('\\hline');
  }
  lines.push('\\end{tabular}');
  if (String(caption).trim()) lines.push(`\\caption{${escapeTableText(caption)}}`);
  if (safeLabel) lines.push(`\\label{${safeLabel}}`);
  if (needsFloat) lines.push('\\end{table}');
  return lines.join('\n') + '\n';
}
