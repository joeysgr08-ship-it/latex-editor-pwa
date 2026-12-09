import { TexEngine, unpackTarGz, parsePackIndex, defaultPacks, resolveMissing } from './tex-engine/dist/index.js';

const asset = async path => {
  const response = await fetch(new URL(`./tex-engine/${path}`, import.meta.url));
  if (!response.ok) throw new Error(`Compiler asset could not be loaded: ${path}`);
  return new Uint8Array(await response.arrayBuffer());
};

let enginePromise;
let packIndex;
const latinPdfFonts = {
  baskerville: ['LibreBaskervilleRegular.ttf','LibreBaskervilleRegularBold.ttf','LibreBaskervilleItalic.ttf','LibreBaskervilleItalicBold.ttf'],
  palatino: ['texgyrepagella-regular.otf','texgyrepagella-bold.otf','texgyrepagella-italic.otf','texgyrepagella-bolditalic.otf'],
  georgia: ['NotoSerifRegular.ttf','NotoSerifRegularBold.ttf','NotoSerifItalic.ttf','NotoSerifItalicBold.ttf'],
  garamond: ['EBGaramondRegular.ttf','EBGaramondRegularBold.ttf','EBGaramondItalic.ttf','EBGaramondItalicBold.ttf'],
  charter: ['XCharter-Regular.otf','XCharter-Bold.otf','XCharter-Italic.otf','XCharter-BoldItalic.otf'],
  times: ['texgyretermes-regular.otf','texgyretermes-bold.otf','texgyretermes-italic.otf','texgyretermes-bolditalic.otf'],
  sans: ['NotoSansRegular.ttf','NotoSansRegularBold.ttf','NotoSansItalic.ttf','NotoSansItalicBold.ttf']
};
const cjkPdfFonts = { jhenghei: 'FandolHei-Big5.otf', kai: 'FandolKai-Big5.otf', ming: 'NotoSerifCJKtc-Big5.otf', pingfang: 'NotoSansCJKtc-Big5.otf' };
const installedPacks = new Set();

async function loadEngine() {
  installedPacks.clear();
  const wasm = await asset('wasm/tectonic_wasm.wasm');
  const engine = await TexEngine.load(wasm);
  const bundle = await unpackTarGz(await asset('wasm/tectonic-bundle.tar.gz'));
  engine.addFiles(bundle);
  const cjkSupport = await unpackTarGz(await asset('wasm/cjk-support.tar.gz'));
  engine.addFiles(cjkSupport);
  packIndex = parsePackIndex(JSON.parse(new TextDecoder().decode(await asset('wasm/packs/packs-index.json'))));
  for (const pack of defaultPacks(packIndex)) {
    const files = await unpackTarGz(await asset(`wasm/packs/pack-${pack.id}.tar.gz`));
    engine.addFiles(files);
    installedPacks.add(pack.id);
  }
  // Install font files last so bundled TeX packs cannot replace the exact files
  // used by the live-preview @font-face declarations.
  for (const name of new Set([...Object.values(latinPdfFonts).flat(), ...Object.values(cjkPdfFonts)])) {
    engine.addFile(name, await asset(`../fonts/${name}`));
  }
  return engine;
}


function applyFontSettings(source, entry, settings = {}) {
  if (!/\.tex$/i.test(entry) || !/\\documentclass(?:\s*\[[^\]]*\])?\s*\{[^}]+\}/.test(source)) return source;
  const latin = latinPdfFonts[settings.latin] ? settings.latin : 'baskerville';
  const cjk = cjkPdfFonts[settings.cjk] || cjkPdfFonts.jhenghei;
  const begin = /\\begin\s*\{\s*document\s*\}/g;
  let match;
  while ((match = begin.exec(source))) {
    const lineStart = source.lastIndexOf('\n', match.index - 1) + 1;
    const prefix = source.slice(lineStart, match.index);
    if (/(^|[^\\])%/.test(prefix)) continue;
    const [regular, bold, italic, boldItalic] = latinPdfFonts[latin];
    const hasCjkPackage = /\\usepackage(?:\s*\[[^\]]*\])?\s*\{[^}]*\b(?:xeCJK|ctex)\b[^}]*\}/i.test(source);
    const alreadyHasFontspec = /\\usepackage(?:\s*\[[^\]]*\])?\s*\{[^}]*\bfontspec\b[^}]*\}/i.test(source);
    const setup = `${alreadyHasFontspec ? '' : '\\usepackage{fontspec}'}${hasCjkPackage ? '' : '\\usepackage{xeCJK}'}\\setmainfont[BoldFont=${bold},ItalicFont=${italic},BoldItalicFont=${boldItalic}]{${regular}}\\setCJKmainfont[AutoFakeBold=2]{${cjk}}`;
    return source.slice(0, match.index) + setup + source.slice(match.index);
  }
  return source;
}

function getEngine() {
  if (!enginePromise) enginePromise = loadEngine();
  return enginePromise;
}

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      await getEngine();
      self.postMessage({ type: 'ready' });
    } catch (error) {
      self.postMessage({ type: 'fatal', message: error.message || String(error) });
    }
    return;
  }
  if (data.type !== 'compile') return;
  const { id, entry, files, fontSettings } = data;
  try {
    self.postMessage({ type: 'progress', id, message: 'Loading local TeX engine…' });
    const engine = await getEngine();
    const compileFiles = { ...files, [entry]: applyFontSettings(files[entry] || '', entry, fontSettings) };
    for (const [name, contents] of Object.entries(compileFiles)) engine.addFile(name, contents);
    self.postMessage({ type: 'progress', id, message: 'Compiling PDF…' });
    let result = engine.compile({ entry, synctex: true });
    let rounds = 0;
    while (result.missingFiles?.length && rounds < 5) {
      const resolution = resolveMissing(packIndex, result.missingFiles, [...installedPacks].map(id => ({ id })));
      if (!resolution.packs.length) break;
      for (const pack of resolution.packs) {
        const packFiles = await unpackTarGz(await asset(`wasm/packs/pack-${pack.id}.tar.gz`));
        engine.addFiles(packFiles);
        installedPacks.add(pack.id);
      }
      result = engine.compile({ entry, synctex: true });
      rounds++;
    }
    const rawPdf = result.status === 'failed' ? null : engine.pdf();
    const pdf = rawPdf ? new Uint8Array(rawPdf).slice() : null;
    const syncOutput = result.outputs?.find(output => output.kind === 'synctex');
    const syncBytes = syncOutput ? engine.output(syncOutput.name) : null;
    const synctex = syncBytes ? new Uint8Array(syncBytes).slice() : null;
    const unresolved = result.missingFiles?.length
      ? resolveMissing(packIndex, result.missingFiles, [...installedPacks].map(id => ({ id }))).unsupported
      : [];
    const transfer = [];
    if (pdf) transfer.push(pdf.buffer);
    if (synctex) transfer.push(synctex.buffer);
    self.postMessage({ type: 'result', id, result, pdf, synctex, unsupported: unresolved }, transfer);
  } catch (error) {
    enginePromise = null;
    self.postMessage({ type: 'error', id, message: error.message || String(error) });
  }
};
