/**
 * Safe CSV export utilities with formula-injection neutralization.
 * Prefixes leading =, +, -, @, tab, or CR characters before quoting.
 */

export function escapeCsvCell(rawValue) {
  if (rawValue === null || rawValue === undefined) {
    return '""';
  }
  let str = String(rawValue).replace(/\r\n|\r|\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCsvContent(headers = [], rows = []) {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(',');
  const dataLines = rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(','));
  return [headerLine, ...dataLines].join('\n');
}

export function downloadCsvFile(filename, headers = [], rows = []) {
  const csv = buildCsvContent(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename || 'report.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
