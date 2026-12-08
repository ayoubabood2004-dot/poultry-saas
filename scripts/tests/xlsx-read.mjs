// قارئ ملفّ إكسل مستقلّ عن الكاتب (src/lib/export/xlsx.ts) لفحوص التصدير: ZIP بلا الوحدة (الرأس المحلّيّ = الدليل، وCRC-32 من zlib، والأجزاء
// متلاصقة، والأسماء UTF-8)، وكلّ جزء XML بمحلّل صارم (التعشيش والسمات والكيانات والحروف الجائزة)، والخلايا من الورقة. نُقل من xlsx-export.test.mjs
// كما هو ليقرأ به table-export وday-balance الملفّ الذي يصنعه الشريط.
import * as zlib from 'node:zlib';

/** CRC-32 مستقلّ عن الوحدة: zlib في Node 22، وبلاه الخوارزمية بتّاً بتّاً (لا جدول). */
export const crc32 =
  zlib.crc32 ??
  ((data) => {
    let crc = ~0;
    for (const byte of data) {
      crc ^= byte;
      for (let k = 0; k < 8; k += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return ~crc >>> 0;
  });

/** الملفّ بأجزائه: كلّ حقل في الدليل يطابق الرأس المحلّيّ، وCRC-32 كلّ جزء، والأجزاء متلاصقة من أوّل بايت إلى نهاية الدليل. */
export function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (at) => view.getUint16(at, true);
  const u32 = (at) => view.getUint32(at, true);
  const problems = [];
  const expect = (ok, why) => ok || problems.push(why);
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  const end = bytes.length - 22;
  expect(u32(end) === 0x06054b50, 'end record signature');
  const count = u16(end + 10);
  expect(u16(end + 4) === 0 && u16(end + 6) === 0 && u16(end + 8) === count && u16(end + 20) === 0, 'end record: one disk, no comment');
  const size = u32(end + 12);
  const start = u32(end + 16);
  expect(start + size === end, 'central directory ends at the end record');
  const files = [];
  let at = start;
  let next = 0;
  for (let i = 0; i < count; i += 1) {
    expect(u32(at) === 0x02014b50, `central signature ${i}`);
    const entry = {
      made: u16(at + 4),
      need: u16(at + 6),
      flags: u16(at + 8),
      method: u16(at + 10),
      time: u16(at + 12),
      date: u16(at + 14),
      crc: u32(at + 16),
      csize: u32(at + 20),
      usize: u32(at + 24),
      extra: u16(at + 30),
      comment: u16(at + 32),
      disk: u16(at + 34),
      internal: u16(at + 36),
      external: u32(at + 38),
      offset: u32(at + 42),
    };
    const nameLength = u16(at + 28);
    entry.name = utf8.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + entry.extra + entry.comment;
    const o = entry.offset;
    expect(o === next, `${entry.name}: right after the previous part`);
    expect(u32(o) === 0x04034b50, `${entry.name}: local signature`);
    const local = [u16(o + 4), u16(o + 6), u16(o + 8), u16(o + 10), u16(o + 12), u32(o + 14), u32(o + 18), u32(o + 22), u16(o + 26)];
    expect(JSON.stringify(local) === JSON.stringify([entry.need, entry.flags, entry.method, entry.time, entry.date, entry.crc, entry.csize, entry.usize, nameLength]), `${entry.name}: local header = central`);
    const from = o + 30 + u16(o + 26) + u16(o + 28);
    expect(utf8.decode(bytes.subarray(o + 30, o + 30 + u16(o + 26))) === entry.name, `${entry.name}: local name`);
    entry.data = bytes.subarray(from, from + entry.csize);
    expect(crc32(entry.data) === entry.crc, `${entry.name}: CRC-32`);
    entry.text = utf8.decode(entry.data);
    next = from + entry.csize;
    files.push(entry);
  }
  expect(next === start, 'central directory right after the last part');
  expect(at === end, 'central directory size');
  return { files, problems };
}

const XML_CHARS = /^[\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]*$/u;
const XML_NAME = /^[A-Za-z_][\w.:-]*$/;
const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const START_TAG = /<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/y;
const END_TAG = /<\/([^\s>]+)\s*>/y;

/** نصّ XML بكياناته: الخمسة والرقمية وحدها، و& بلا كيان خطأ. */
function decode(raw, where) {
  return raw.replace(/&([^;&]*);|&/g, (whole, ref) => {
    if (ref === undefined) throw new Error(`${where}: a bare &`);
    const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[ref];
    if (named) return named;
    const numeric = /^#(?:x([0-9A-Fa-f]+)|(\d+))$/.exec(ref);
    if (!numeric) throw new Error(`${where}: unknown entity ${whole}`);
    return String.fromCodePoint(numeric[1] ? parseInt(numeric[1], 16) : Number(numeric[2]));
  });
}

/** محلّل XML صارم بما يكفي لما يكتبه الكاتب: الإعلان أوّلاً، وجذر واحد، والتعشيش، وسمات بلا تكرار، والكيانات، والحروف الجائزة في XML 1.0. */
export function parseXml(text, where) {
  if (!XML_CHARS.test(text)) throw new Error(`${where}: a character XML 1.0 does not allow`);
  if (!text.startsWith(DECLARATION)) throw new Error(`${where}: declaration`);
  let i = DECLARATION.length;
  const stack = [];
  let root = null;
  const fail = (why) => {
    throw new Error(`${where} @${i}: ${why}`);
  };
  while (i < text.length) {
    if (text[i] === '<') {
      if (text.startsWith('</', i)) {
        END_TAG.lastIndex = i;
        const close = END_TAG.exec(text);
        if (!close) fail('end tag');
        const open = stack.pop();
        if (!open || open.name !== close[1]) fail(`</${close[1]}> closes ${open?.name}`);
        i = END_TAG.lastIndex;
        continue;
      }
      if (text.startsWith('<!', i) || text.startsWith('<?', i)) fail('unexpected markup');
      START_TAG.lastIndex = i;
      const tag = START_TAG.exec(text);
      if (!tag) fail('start tag');
      const [, name, attributes, empty] = tag;
      if (!XML_NAME.test(name)) fail(`name ${name}`);
      if (root && !stack.length) fail('a second root');
      const attrs = {};
      for (const [, key, , double, single] of attributes.matchAll(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
        if (!XML_NAME.test(key)) fail(`attribute ${key}`);
        if (Object.hasOwn(attrs, key)) fail(`attribute ${key} twice`);
        attrs[key] = decode(double ?? single, where);
      }
      const node = { name, attrs, children: [], text: '' };
      if (stack.length) stack.at(-1).children.push(node);
      else root = node;
      if (!empty) stack.push(node);
      i = START_TAG.lastIndex;
      continue;
    }
    const stop = text.indexOf('<', i);
    const raw = text.slice(i, stop < 0 ? text.length : stop);
    if (raw.includes(']]>')) fail(']]> in text');
    if (stack.length) stack.at(-1).text += decode(raw, where);
    else if (raw.trim()) fail('text outside the root');
    i += raw.length;
  }
  if (stack.length || !root) fail('unclosed');
  return root;
}

export const kids = (node, name) => (node?.children ?? []).filter((child) => child.name === name);
export function find(node, name) {
  for (const child of node?.children ?? []) {
    if (child.name === name) return child;
    const deep = find(child, name);
    if (deep) return deep;
  }
  return null;
}

/** الملفّ مفكوكاً ومقروءاً: الأجزاء بأسمائها، وكلّ XML شجرة؛ وما لا يُقرأ خطأ مسمّى. */
export function open(bytes) {
  const { files, problems } = unzip(bytes);
  const trees = {};
  const broken = [];
  for (const file of files) {
    try {
      trees[file.name] = parseXml(file.text, file.name);
    } catch (error) {
      broken.push(error.message);
    }
  }
  return { files, problems, trees, broken };
}

/** الخلايا والصفوف من ورقة: لكلّ مرجع نمطه ونوعه وقيمته (<v>) أو نصّه (<is><t>). */
export function sheetCells(sheet) {
  const rows = kids(find(sheet, 'sheetData'), 'row');
  const cells = new Map();
  for (const row of rows) {
    for (const c of kids(row, 'c')) {
      const t = find(c, 't');
      cells.set(c.attrs.r, { s: Number(c.attrs.s), type: c.attrs.t ?? null, v: kids(c, 'v')[0]?.text ?? null, text: t ? t.text : null, space: t?.attrs['xml:space'] ?? null });
    }
  }
  return { rows, cells };
}
