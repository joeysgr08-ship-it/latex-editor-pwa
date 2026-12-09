const BACKSLASH = String.fromCharCode(92);

function normalizePath(value) {
  let path = String(value || '').split(BACKSLASH).join('/');
  while (path.startsWith('./')) path = path.slice(2);
  while (path.startsWith('/')) path = path.slice(1);
  return path;
}

export async function decodeSyncTex(bytes) {
  if (!bytes) return '';
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (data[0] === 0x1f && data[1] === 0x8b) {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new TextDecoder().decode(await new Response(stream).arrayBuffer());
  }
  return new TextDecoder().decode(data);
}

export function parseSyncTex(text) {
  const inputs = new Map();
  const nodes = [];
  let page = 0, unit = 1, xOffset = 0, yOffset = 0;
  for (const row of text.split(/\r?\n/)) {
    let m;
    if ((m = row.match(/^Input:(\d+):(.*)$/))) { inputs.set(Number(m[1]), m[2]); continue; }
    if ((m = row.match(/^Unit:(\d+)/))) { unit = Math.max(1, Number(m[1])); continue; }
    if ((m = row.match(/^X Offset:(-?\d+)/))) { xOffset = Number(m[1]); continue; }
    if ((m = row.match(/^Y Offset:(-?\d+)/))) { yOffset = Number(m[1]); continue; }
    if ((m = row.match(/^\{(\d+)$/))) { page = Number(m[1]); continue; }
    if (row.startsWith('}')) { page = 0; continue; }
    if (page && (m = row.match(/^[hvgxk](\d+),(\d+):(-?\d+),(-?\d+)/))) {
      nodes.push({ page, file: Number(m[1]), line: Number(m[2]), x: Number(m[3]), y: Number(m[4]) });
    }
  }
  return { inputs, nodes, unit, xOffset, yOffset };
}

export function mapSyncInputs(map, entryDoc, projectDocs = []) {
  if (!map || !entryDoc) return map;
  const mainPath = normalizePath(entryDoc.name);
  for (const [id, path] of map.inputs) {
    if (id === 1 || path === 'texput') map.inputs.set(id, mainPath);
  }
  const files = projectDocs.length ? projectDocs : [entryDoc];
  const ordered = [], seen = new Set([mainPath]);
  const includePattern = new RegExp(BACKSLASH + BACKSLASH + '(?:input|include)\\s*\\{([^}]+)\\}', 'g');
  const extensionPattern = new RegExp('\\.[A-Za-z0-9]+$');
  const visit = doc => {
    includePattern.lastIndex = 0;
    let match;
    while ((match = includePattern.exec(doc.text || ''))) {
      let target = normalizePath(match[1].trim());
      if (!extensionPattern.test(target)) target += '.tex';
      if (target.split('/').includes('..')) continue;
      const base = doc.name.includes('/') ? doc.name.slice(0, doc.name.lastIndexOf('/') + 1) : '';
      if (!target.startsWith('/')) target = normalizePath(base + target);
      const child = files.find(file => normalizePath(file.name) === target);
      if (child && !seen.has(target)) { seen.add(target); ordered.push(child); visit(child); }
    }
  };
  visit(entryDoc);
  const blankIds = [...map.inputs].filter(([id, path]) => id !== 1 && !path).map(([id]) => id);
  const nodeLines = new Map();
  for (const node of map.nodes) nodeLines.set(node.file, Math.max(nodeLines.get(node.file) || 0, node.line));
  const candidates = blankIds.filter(id => nodeLines.has(id)).map(id => ({ id, maxLine: nodeLines.get(id) }));
  for (const doc of ordered) {
    const sourceLineCount = (doc.text || '').split(/\r?\n/).length;
    candidates.sort((a, b) => Math.abs(a.maxLine - sourceLineCount) - Math.abs(b.maxLine - sourceLineCount) || a.id - b.id);
    const match = candidates.shift();
    if (match) map.inputs.set(match.id, normalizePath(doc.name));
  }
  return map;
}

export function findSourceNode(map, fileName, line) {
  if (!map?.nodes?.length) return null;
  const normalized = normalizePath(fileName);
  const fileIds = [...map.inputs].filter(([, path]) => path && normalizePath(path) === normalized).map(([id]) => id);
  if (!fileIds.length) return null;
  const candidates = map.nodes.filter(n => fileIds.includes(n.file));
  if (!candidates.length) return null;
  const target = Number(line) || 1;
  candidates.sort((a, b) => Math.abs(a.line - target) - Math.abs(b.line - target) || a.page - b.page || a.x - b.x);
  return candidates[0];
}

export function findNodeAtPoint(map, page, xPt, yTopPt) {
  if (!map?.nodes?.length) return null;
  const divisor = 65536 * (map.unit || 1);
  let best = null, bestDistance = Infinity;
  for (const node of map.nodes) {
    if (node.page !== page || !map.inputs.get(node.file)) continue;
    const x = node.x / divisor + map.xOffset / 65536;
    const y = node.y / divisor + map.yOffset / 65536;
    const distance = Math.hypot(x - xPt, y - yTopPt);
    if (distance < bestDistance) { best = node; bestDistance = distance; }
  }
  return best;
}

export function syncPoint(map, node) {
  const divisor = 65536 * (map?.unit || 1);
  return { x: node.x / divisor + (map?.xOffset || 0) / 65536, y: node.y / divisor + (map?.yOffset || 0) / 65536 };
}
