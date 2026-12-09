# LaTeX Editor

A static, offline-first LaTeX writing studio for Windows browsers and iPad Safari. It includes a browser-side Tectonic/XeTeX WebAssembly compiler, MathJax, a curated TeX package bundle, and a local PDF.js viewer for SyncTeX source navigation. There is no compiler server, account backend, or source upload.

## Windows: edit and compile locally

1. Extract the complete app folder from `latex-editor-pwa.zip`.
2. Double-click `start-local.bat` in the extracted folder. (Or run `py -m http.server 8000 --bind 127.0.0.1` in PowerShell there.)
3. Open `http://localhost:8000` in Edge, Chrome, or Firefox.
4. Use **Import project folder** to bring in a multi-file TeX source project, then open its main `.tex` file and choose **Compile PDF**.

The first compile loads the local WebAssembly engine and TeX data; subsequent runs reuse the loaded engine. No MiKTeX installation is required for the bundled compiler. Serve the app over localhost rather than opening `index.html` as `file://`; browser module workers need an HTTP origin. Keep the PowerShell window open while using the local site. Source files and PDFs are processed in the browser on your computer.

The folder importer reads source and text files (`.tex`, `.bib`, `.bst`, `.sty`, `.cls`, `.cfg`, `.def`, `.clo`, `.ldf`, `.fd`, `.txt`) while retaining their relative paths. This enables `\\input` / `\\include`, shared package files, and bibliography compilation. It does **not** yet import image/PDF assets such as files used by `\\includegraphics`; those need a future binary-asset import feature. Very large text projects may exceed browser local-storage limits.

## iPad: install once, then compile without your computer

Safari does not install a service worker from a `file://` HTML document. Publish the complete folder once to a static **HTTPS** host (for example GitHub Pages or Cloudflare Pages). Preserve the complete folder structure, including `tex-engine/`, `tex-engine-assets.json`, `mathjax/`, `mathjax-assets.json`, `pdfjs/`, `fonts/`, `synctex.js`, `table-builder.js`, and `.nojekyll`.

1. Open the published HTTPS address in Safari while online.
2. Wait for **Ready for offline use** in the Documents sidebar. Initial setup caches about 90 MB of compiler, typesetting, and bundled font assets. If Safari requests it, refresh once and wait for the ready message.
3. Tap **Share → Add to Home Screen**, then launch the app from its Home Screen icon once online.
4. After the cache is ready, the iPad can edit and compile PDFs offline without the Windows computer. The static host is only needed again for updates or reinstalling.

The named font choices use bundled, license-compatible font files (for example, Libre Baskerville and TeX Gyre equivalents rather than proprietary system font binaries), so the same selected files render both preview and PDF and do not depend on fonts installed on that device. The Chinese selector maps “微軟正黑體風格” to Fandol Hei, “標楷體風格” to Fandol Kai, New Ming-style to Noto Serif TC (compatible open font, not Microsoft's proprietary PMingLiU), and Pingfang-style to Noto Sans TC; proprietary Microsoft/PingFang binaries are not redistributed. Font subsets cover Big5 Traditional Chinese and common punctuation.

Documents are stored in the browser on each device and are not sent to the static host. Use **Export all documents** for a portable JSON backup. Browser storage can be cleared by iPadOS, so keep a backup of important work.

## Features

- Multi-file TeX source projects with subfolder paths, isolated per-project compilation, `.bib` / `.sty` / `.cls` companions, and project-aware diagnostics
- Live cross-file section outline; click an entry to jump to the source file and heading
- Citation and cross-reference pickers populated from project `.bib` entries and `\\label{...}` tags
- On-device PDF compilation with Tectonic/XeTeX WebAssembly, bibliography processing, PDF.js page rendering/download, compiler diagnostics, SyncTeX PDF-click-to-source and source-line-to-PDF navigation
- Multiple local files, autosave, rename, duplicate, `.tex` / `.txt` / `.bib` and support-file import, and JSON backup / restore
- LaTeX autocomplete for 100+ common commands, environments, packages, project-defined macros, bibliography keys, and cross-reference labels; accept with Enter or Tab
- Manual local version checkpoints for the active source file, with restore and delete
- Source editor with line numbers, cursor location, word/character counts, adjustable type size, and section outline
- Smart brace pairing, environment-aware Enter, multi-line indent / outdent, go to line, and Ctrl/⌘+S
- Find / replace, next / previous match, and case-sensitive search
- Quick insert for sections, equations, tables, figures, matrices, citations, references, footnotes, theorems, and Greek/math symbols; visual table builder with adjustable rows, columns, alignment, captions and labels
- Academic paper, lecture notes, math assignment, letter, and a three-file research-project starter template
- Live MathJax preview, adjustable split pane, PDF view, and bundled English/Traditional Chinese fonts; the selected font files are used by both the live preview and the XeLaTeX PDF compiler (Libre Baskerville, TeX Gyre Pagella/Termes, EB Garamond, XCharter, Noto Serif/Sans, Fandol Hei/Kai, and Noto CJK TC)
- Source structural checks, browser print-to-PDF, responsive layout, local autosave, and offline PWA caching

## PDF/source navigation and visual tables

- After **Compile PDF**, click a point on a PDF page to jump the source editor to the closest SyncTeX-mapped line. In a multi-file project, the matching source file opens when SyncTeX identifies the file.
- To go the other way, place the source caret on a line and press **Locate** in the PDF pane; the matching page and position are highlighted.
- Choose **Grid…** in the toolbar to build a table: set row/column counts, per-column alignment, header row, caption and label, then insert generated LaTeX at the caret. Cell text is escaped before insertion.

## Keyboard shortcuts

- `Ctrl/⌘ + S` — save now
- `Ctrl/⌘ + F` — find and replace
- `Ctrl/⌘ + G` — next match (`Shift` for previous)
- `Ctrl/⌘ + L` — go to line
- `Tab` / `Shift + Tab` — indent / outdent

## Compiler scope

The bundled engine is Tectonic/XeTeX with a curated TeX bundle and package sets, not a complete TeX Live installation. Common LaTeX packages and bibliographies are supported; uncommon packages may be missing, and shell-escape workflows are not supported. Compiler failures and missing packages are reported in the diagnostics panel. Binary project assets (images and PDFs) are not yet imported by the folder importer, so documents that use `\\includegraphics` need those assets added through a future feature before they can compile here.

This is currently a **local-first static PWA**, not a hosted collaboration service. It does not yet provide shared accounts, real-time coauthoring, reviewer roles, track-change approval, full version history, external Git/Dropbox/Zotero/Mendeley OAuth sync, remote AI assistance, Python execution, or MCP endpoints. Those need server-side identity, storage, synchronization, OAuth secrets, and/or isolated code execution; they cannot be safely enabled by adding client-side buttons to this static app.

The engine package (`glyphtex-engine` 0.1.7) is MIT-licensed; see `tex-engine/LICENSE` and `tex-engine/THIRD_PARTY_NOTICES.md`. Bundled font licenses and notices are in `fonts/` (including the Fandol GPL font exception and Google Fonts OFL texts). TeX files in the bundle and package packs retain their own licenses. MathJax's license is at `mathjax/LICENSE.txt`; PDF.js is vendored under `pdfjs/` under its included license.
