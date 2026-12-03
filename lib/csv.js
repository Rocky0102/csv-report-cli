'use strict';

function parseCsv(text) {
  const source = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }
    if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (character !== '\r') {
      field += character;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => String(cell).trim() !== ''));
}

function parseObjects(text) {
  const rows = parseCsv(text);
  if (rows.length === 0) return { header: [], records: [] };
  const header = rows[0].map((name) => String(name).trim());
  const records = rows.slice(1).map((cells) => {
    const record = {};
    header.forEach((name, index) => {
      record[name] = String(cells[index] === undefined ? '' : cells[index]).trim();
    });
    return record;
  });
  return { header, records };
}

function toCsv(header, records) {
  const escape = (value) => {
    const text = String(value === undefined || value === null ? '' : value);
    return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  return [header.map(escape).join(',')]
    .concat(records.map((record) => header.map((name) => escape(record[name])).join(',')))
    .join('\n') + '\n';
}

module.exports = { parseCsv, parseObjects, toCsv };