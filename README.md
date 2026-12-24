# Agenty Mobile

[![CI](https://github.com/NamHuynh208/agenty-mobile/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/NamHuynh208/agenty-mobile/actions/workflows/ci.yml)

**Live app:** https://agenty.namprojects.site (open it in Safari on an iPhone; you need your own API key)

No key? Look around with [sample files and a simulated AI](https://agenty.namprojects.site/demo).

**Agenty Mobile** is an iPhone-first AI assistant for editing Word, Excel, PowerPoint, and PDF files with your own API key.

It is a PWA that runs in Safari on iPhone and uses your OpenAI-compatible API. **It is not a native app, an IPA file or an App Store release.** There is no processing backend by design: files are read and edited on the device, and only content you confirm is sent to the AI API. The interface is in Vietnamese.

## Features in version 0.1.0

| Format | What works | Important limits |
|---|---|---|
| Word `.docx` | Create text documents; read paragraphs, tables, headers and footers; edit paragraphs; AI-suggested replacements and form filling; export a new copy | Not a Word layout engine. Track Changes is read-only. Layout is not guaranteed when text gets longer; images, text boxes and embedded objects are not fully read. |
| Excel `.xlsx` | Create sheets from TSV; read cells, types, formulas, cached values and formats; edit cells with an explicit type; AI suggestions; export a new file | Edits only cells that already exist in the XML. The editor cannot add sheets, rows or columns. No formula engine: the formula cache is cleared on edit so Excel recalculates instead of keeping stale numbers. DDE, URL and external workbook formulas cannot be created. |
| PowerPoint `.pptx` | Create simple text slides; read and edit slide text; AI suggestions; keeps existing images and charts | Cannot edit chart or SmartArt data, render slides, or prevent text overflow the way Office does. |
| PDF `.pdf` | Read the text layer by page; create PDFs with Vietnamese text; reorder, remove and duplicate pages; rotate pages; add overlay text | No OCR for scans, cannot edit or delete original PDF text, no Word-like layout editing. |

- Vietnamese chat, `/models` listing, request cancellation.
- Ready-made addresses for OpenAI, Google Gemini, OpenRouter, Groq, DeepSeek, Mistral and xAI, plus a custom address. Each one was checked against the provider's documentation and from Chromium and WebKit.
- The AI returns only JSON proposals that refer to existing item IDs; the app validates them and shows before/after. Nothing is applied until you approve it.
- No `exec`, no `eval`, no running Python or other code from the AI, no access to device files on its own.
- The provider, key and model are remembered on the device, one key per provider, so the app opens ready to use. The key is stored in localStorage **without encryption** and is never part of the build, logs, URLs or offline cache. *Cài đặt* says so and has a button that erases every saved key.
- Up to 15 MB per file, 20,000 paragraphs/cells and 100 PDF pages; the AI context is limited and its coverage is reported clearly. Office unzipping and XML processing run in a Web Worker.
- Light/dark themes, file picker, downloads, and Web Share where the browser supports it; static assets are cached for offline use after the first successful load.

## Try it on Windows

Requires Node.js 22.12+ or 24 LTS, and npm.

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173` on the computer. The dev server only serves app files; it has no document processing endpoint or API proxy. Press Ctrl+C in the terminal to stop it.

**Do not open `index.html` by double-clicking it or through file://.** ES modules, the worker and the service worker need a web origin.

## Put it on an iPhone

**Domain:** `https://agenty.namprojects.site`, hosted on Cloudflare Pages. See `CLOUDFLARE.md` for uploading and attaching a custom domain; `npm run release` creates `release/agenty-mobile-cloudflare.zip`.

1. Build:
   ```powershell
   npm run build
   ```
2. Upload the **contents of `dist/`** to an HTTPS static host you control: GitHub Pages, Cloudflare Pages, Netlify or your own. The folder contains no API key. No backend is needed to read files, but a host is still needed to serve the HTML, JS and fonts.
3. For GitHub Pages: push the `dist` folder to a `gh-pages` branch, then choose that branch in Settings → Pages. Do not push `node_modules`, data files or API keys.
4. Open the HTTPS URL in **Safari on the iPhone** → Share → **Add to Home Screen** → open Agenty.
5. In Settings (*Cài đặt*), choose a provider, enter the API key and the name of a model that supports `/chat/completions`. Do this in the installed app: it does not share storage with Safari.
6. Pick a file from Files/iCloud Drive. Edit it by hand, or agree to send its content to use AI. After approving, **download the current version** or use **Share → Save to Files**.

HTTP over a LAN IP address is only useful for trying some flows; it does not allow PWA install or offline use the way HTTPS does. The computer's `localhost` cannot be used as an address on the iPhone.

### Required from the API: CORS

A client-only app cannot bypass CORS. The provider must allow the app's origin over HTTPS, including the `OPTIONS` preflight and:

```text
Access-Control-Allow-Origin: https://your-host.example
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Headers: Authorization, Content-Type
```

`*` also works if the provider allows it and no cookies are used. The app sends a Bearer token and no cookies; redirects are rejected so the key is never forwarded to another host. A successful `/models` call does not guarantee that the chat model works.

Calls from a browser were blocked by Anthropic, NVIDIA and Cerebras when checked on 2026-12-24, so they are not in the list. Claude models can be used through OpenRouter.

If an endpoint works in the Windows app but blocks browser CORS, **this PWA cannot call it**. The provider must enable CORS, or you need a native app or your own backend; no JavaScript trick solves that safely. Do not use a public CORS proxy, because it can expose your key and documents.

## Workflow

- **Assistant:** type a request and attach a file if needed. For files, review how many items will be sent and tick to agree; changing the file or scope requires agreeing again.
- **Suggested edits:** make a specific request such as "Replace Nguyễn Văn An with Nguyễn Văn Bình and leave the rest unchanged"; ask the AI to propose edits → check Before/After → Apply.
- **Documents:** search for and select paragraphs or cells so that only the needed scope is sent; manual editing needs no API. 40 items are shown at a time, which does not mean only 40 are read.
- **New files:** Word/PDF use plain text, Excel uses TSV (tab-separated), PPTX uses `---` lines to separate slides. You can draft content with the AI and paste it into the new file form; the chat does not generate files with code.
- **New Excel files:** strings are kept as typed, including `00123` or text starting with `=`. For a number or formula cell, edit the cell and choose an explicit type. Open the file in Excel to recalculate formulas.
- **PDF:** the order `3,1` exports page 3 before page 1; `1-3,5` keeps pages 1–3 and 5. Overlays use point coordinates of the unrotated page, with the origin at the bottom; check the preview.

## Safety and privacy

- The app never uploads files to its static host and has no telemetry. When you use AI, only the extracted content, file name and warnings go to the endpoint you entered. The provider may store or process them under its own policy.
- You must trust the host that serves the app: JavaScript on this origin can read the saved keys. Anyone who can unlock the device can use them too, so erase them on a shared device. HTTPS, CSP and avoiding CDNs lower the risk but **do not make the PWA a perfect secret store**.
- History is off by default. If enabled, the 30 most recent chats (last 30 messages each) are saved in localStorage without separate encryption and may contain sensitive data. Turn it off or clear it in Settings to remove the local copy. Files are not stored permanently in the app.
- Edits stay in RAM until you download or share them. iOS may close the tab when memory is low, so save to Files often. Do not rely on beforeunload warnings to protect data on iOS.
- The original is never overwritten. Office files with macros or digital signatures are rejected. Always reopen important files in Office and check them.
- Scanned PDFs are not OCRed; pages with little or no text are listed instead of being reported as fully read.
- After you cancel a request, the provider may still process and bill it. Paid requests are never retried automatically.

## Testing

```powershell
npm test
npx playwright install chromium webkit
npm run test:browser
npm run build
npm audit
```

API tests use fake data and an HTTP mock; **no real key has been used**. Provider CORS was checked with a dummy token only. Playwright WebKit on Windows does not replace Safari on a real iPhone.

## Structure

```text
src/app.js            UI, consent, proposal review, share/download
src/providers.js      provider list and addresses
src/demo.js           /demo: sample files, simulated AI, storage in memory only
src/office.js         Open XML DOCX/XLSX/PPTX and change validation
src/office.worker.js  unzip/read/write Office files off the main thread
src/pdf.js            PDF.js text reading, pdf-lib page creation/editing, Vietnamese font
src/api.js            HTTPS API, timeout/cancel, CORS/error, JSON proposal
src/markdown.js       safe formatting of AI answers (headings, lists, tables, code)
src/storage.js        settings, saved connections (one key per provider), opt-in history
src/style.css         mobile-first, safe areas, light/dark, accessibility
scripts/generate-sw.mjs  caches the app's build assets, never the API or /demo
tests/                unit/integration and browser workflow tests
public/fonts/         Roboto for PDFs (Apache-2.0) and Google Sans Flex for the UI (OFL 1.1), with licenses
dist/                 static build for deployment (generated by npm run build)
```

Libraries and licenses are listed in `THIRD_PARTY_NOTICES.md`.
