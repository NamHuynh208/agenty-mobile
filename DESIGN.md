---
name: Agenty Mobile
description: iPhone-first chat workspace for private-endpoint AI and reviewed document edits.
colors:
  bg: "#fff"
  surface: "#fff"
  container: "#f0f4fa"
  soft: "#dfe8fb"
  text: "#1c1e22"
  muted: "#565c66"
  line: "#cfd6e1"
  accent: "#245bca"
  on-accent: "#fff"
  warn-bg: "#fff4d7"
  warn-text: "#6f4d08"
  err-bg: "#fff0ef"
  err-text: "#a32626"
  dark-bg: "#131417"
  dark-surface: "#1b1d21"
  dark-container: "#212429"
  dark-soft: "#2b3850"
  dark-text: "#e5e7eb"
  dark-muted: "#b6bcc6"
  dark-line: "#454b55"
  dark-accent: "#a8c8ff"
  dark-on-accent: "#102341"
  dark-warn-bg: "#392d16"
  dark-warn-text: "#f2d38b"
  dark-err-bg: "#3b2329"
  dark-err-text: "#ffb7b2"
typography:
  welcome:
    fontSize: "clamp(1.7rem, 7.4vw, 2.5rem)"
    fontWeight: 500
    lineHeight: 1.25
  headline:
    fontSize: "1.75rem"
    fontWeight: 500
    lineHeight: 1.25
  title:
    fontSize: "1.2rem"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "16px"
    lineHeight: 1.5
  button:
    fontSize: "0.94rem"
    fontWeight: 600
  field:
    fontSize: "1rem"
    lineHeight: 1.4
  helper:
    fontSize: "0.83rem"
    lineHeight: 1.5
rounded:
  field: "14px"
  notice: "16px"
  block: "18px"
  card: "24px"
  composer: "28px"
  pill: "99px"
---

# Design System: Agenty Mobile

## Overview

A quiet chat screen in the style of current mobile AI assistants, the Gemini app in particular: white canvas, a two-line greeting, pill suggestions, one large rounded composer and a side drawer. Only the style is borrowed. The name, the navy "A" icon, the cobalt accent and the greeting gradient belong to Agenty; no Google or Gemini logo, name or asset is used in the interface, apart from "Google Gemini" as an entry in the provider list.

It is a web PWA, not a native iOS interface. Source of truth: `src/style.css` and `src/app.js` (redesign of 2026-12-24). `.impeccable/design.json` and the surface brief still describe the earlier navy-header look.

## Colors

- `accent` marks primary actions, links, icons in suggestions, caret and focus. `on-accent` is its foreground.
- `container` fills pills, cards, user messages and read-only fields. `soft` marks the selected destination, the "Sau" side of a review and the demo bar.
- The greeting word uses `--hello`, a cobalt → violet → plum gradient (lighter in dark mode) with `accent` as fallback. It appears nowhere else.
- Warning and error pairs stay separate from the accent. File badges keep fixed colors: XLSX green, PPTX rust, PDF red, DOCX `soft`/`accent`.
- Every `dark-*` value maps to the same CSS variable in dark mode. Theme is `system`, `light` or `dark`; `theme-color` follows the live `--bg`.

**Theme pair rule.** Change surface and foreground together through the variables.

## Layout

- `#app` is a fixed shell as tall as the visible screen; only `main` scrolls. The composer area is sticky at the bottom of `main`, capped at its height.
- **On-screen keyboard:** iOS does not resize the page, so `fitKeyboard()` in `src/app.js` reads `visualViewport` and sets `--visible-height` and `--visible-top` while the keyboard is open. Pinch zoom is left alone.
- **Safe areas:** the header, side gutters, drawer, composer, panels and dialogs add `env(safe-area-inset-*)`.
- Content is at most 760px wide.
- **From 1000px:** the drawer becomes a permanent 264px rail and the menu button disappears.
- **From 700px:** dialogs are centered boxes; below that they are bottom sheets.
- **Height up to 500px (landscape phone):** helper lines around the composer are hidden so the send button stays visible.

## Components

- **Header:** menu, connection button (model name, or "Thêm API"; opens settings) and new chat. A model name there means a key is saved, not that the connection was tested.
- **Drawer / rail:** Trợ lý, Tài liệu, Cài đặt. The drawer is a native modal `dialog`, so focus, Esc and tap-outside work. The current item has `aria-current=page`.
- **Composer:** attached file card, auto-growing prompt, then a tool row with attach, "Đề xuất chỉnh sửa" and send or stop. Send is muted while the prompt is empty.
- **Messages:** user text in a right-aligned bubble; replies are plain text on the canvas with the Agenty icon. The question shows at once with a waiting line; if the request fails or is stopped the text returns to the composer.
- **Feedback:** one polite status region, sticky at the top of the content, with a close button.
- **Consent:** states how many items go to which address. Changing file, scope, provider or key clears it.
- **Before/after review:** each change shows labelled **Trước** and **Sau** blocks. A proposal is not an edit until it is applied, and an applied edit is not a saved file.
- **Provider form:** a provider fills in a read-only address; "Khác" makes it editable. The form says that keys are stored unencrypted on this device and has a button that erases all of them.
- **Demo bar:** only on `/demo`; says that the AI is simulated and opens the sample files.

Touch targets are at least 44px. Focus uses a 3px accent outline. Hover styles apply only with `hover: hover`. Motion (drawer slide, message rise, breathing icon while waiting) runs only with `prefers-reduced-motion: no-preference`.

## Do's and Don'ts

- Do keep document scope, consent and the Trước/Sau review visible before AI edits are applied.
- Do keep limits and CORS warnings next to the action they concern.
- Do keep provider addresses in `src/providers.js`, so a stored value cannot redirect a provider's key.
- Don't call browser storage a Keychain or say that it is encrypted.
- Don't treat a model name in the header or a model list as proof that chat works.
- Don't claim OCR, original PDF text editing, formula calculation or faithful Office layout.
- Don't claim real-iPhone verification: tests run on Playwright WebKit for Windows.
