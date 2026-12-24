---
name: Agenty Mobile
description: iPhone-first chat workspace for private-endpoint AI and reviewed document edits.
colors:
  bg: "#faf9f9"
  surface: "#fff"
  container: "#f1efef"
  soft: "#dcedfd"
  text: "#1f1f1f"
  muted: "#5b5e62"
  line: "#d8d6d6"
  accent: "#1f55c4"
  on-accent: "#fff"
  fill: "#a2d4ff"
  on-fill: "#0a1a2c"
  glow: "#bfe1ff"
  glow-2: "#dcebfb"
  warn-bg: "#fff4d7"
  warn-text: "#6f4d08"
  err-bg: "#fff0ef"
  err-text: "#a32626"
  dark-bg: "#0f0f0f"
  dark-surface: "#1e1f20"
  dark-container: "#1c1c1d"
  dark-soft: "#233056"
  dark-text: "#e6e6e6"
  dark-muted: "#adb0b3"
  dark-line: "#45474a"
  dark-accent: "#a8c7fa"
  dark-on-accent: "#0c2350"
  dark-fill: "#21409f"
  dark-on-fill: "#eef1ff"
  dark-glow: "#1d3080cc"
  dark-glow-2: "#251d5a99"
  dark-warn-bg: "#392d16"
  dark-warn-text: "#f2d38b"
  dark-err-bg: "#3b2329"
  dark-err-text: "#ffb7b2"
typography:
  welcome:
    fontSize: "clamp(1.75rem, 8.2vw, 2.25rem)"
    fontWeight: 320
    lineHeight: 1.25
  headline:
    fontSize: "1.75rem"
    fontWeight: 320
    lineHeight: 1.22
  title:
    fontSize: "1.15rem"
    fontWeight: 500
    lineHeight: 1.3
  body:
    fontFamily: 'Google Sans Flex, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    fontSize: "16px"
    lineHeight: 1.5
  message:
    fontSize: "1.0625rem"
    lineHeight: 1.55
  button:
    fontSize: "0.94rem"
    fontWeight: 500
  field:
    fontSize: "1rem"
    lineHeight: 1.4
  helper:
    fontSize: "0.83rem"
    lineHeight: 1.5
rounded:
  field: "14px"
  notice: "16px"
  block: "20px"
  menu: "24px"
  card: "28px"
  composer: "32px"
  pill: "99px"
---

# Design System: Agenty Mobile

## Overview

A quiet chat screen modelled on the current Gemini web app: near-white or near-black canvas, a soft blue glow behind the start screen, one thin centred headline, a one-row pill composer and plain suggestion rows. Only the style is borrowed. The typeface is Google Sans Flex, the open font Gemini uses (SIL Open Font License, served from `public/fonts`): width 92 for text, and a light rounded cut for `h1`. The name and the logo are not Google's; "Google Gemini" appears only as an entry in the provider list.

It is a web PWA, not a native iOS interface. Source of truth: `src/style.css` and `src/app.js` (redesign of 2026-12-24). `.impeccable/design.json` and the surface brief still describe the earlier navy-header look.

## Colors

- `fill`/`on-fill` are for primary buttons and send. `accent` is for links, caret, focus and small highlights.
- `surface` is the composer, side rail, cards, dialogs and menus. `container` fills user messages, attached files, code and read-only fields. `soft` marks the "Sau" side of a review.
- Secondary buttons, hover and the selected destination are a 7–8% mix of the text color, so they work on any surface.
- `glow` and `glow-2` are used only behind the start screen (`.stage:has(.home)`): from the bottom edge on phones, behind the composer on larger screens.
- Warning and error pairs stay separate from the accent. File badges keep fixed colors: XLSX green, PPTX rust, PDF red, DOCX `soft`/`accent`.
- Every `dark-*` value maps to the same CSS variable in dark mode. Theme is `system`, `light` or `dark`; `theme-color` follows the live `--bg`.

**Theme pair rule.** Change surface and foreground together through the variables.

## Layout

- `#app` is a fixed shell as tall as the visible screen; only `main` scrolls. The composer area is sticky at the bottom of `main`, capped at its height.
- **On-screen keyboard:** iOS does not resize the page, so `fitKeyboard()` in `src/app.js` reads `visualViewport` and sets `--visible-height` and `--visible-top` while the keyboard is open. Pinch zoom is left alone.
- **Safe areas:** the header, side gutters, drawer, composer, panels and dialogs add `env(safe-area-inset-*)`.
- Content is at most 720px wide.
- **Start screen:** on phones the composer stays at the bottom with suggestions above it; from 700×600px the 660px composer sits at the middle of the screen, headline above, suggestions below, their text aligned with the prompt; the helper line moves to the bottom. Suggestions hide while the keyboard is open.
- **From 1000px:** the drawer becomes a permanent 288px rail that can be folded to icons, the header disappears and the model button moves into the composer.
- **From 700px:** dialogs are centered boxes; below that they are bottom sheets.
- **Height up to 500px (landscape phone):** helper lines around the composer are hidden so the send button stays visible.

## Components

- **Header:** menu, connection button (model name, or "Thêm API") and new chat. The connection button lists the providers that have a saved key, plus settings; with no saved key it goes straight to settings. Switching clears the consent and any open proposal. A model name there means a key is saved, not that the connection was tested.
- **Logo:** `public/icon.svg`, a white check mark whose long stroke becomes the left leg of an "A", with a pale-blue right leg on a glowing blue tile. The PNG icons are rendered from it; the Apple and 512px versions fill the whole square.
- **Drawer / rail:** Cuộc trò chuyện mới, Tài liệu, the "Gần đây" list of chats, and Cài đặt at the bottom. Exactly one item is current: an empty start screen marks the new-chat item, an open chat marks its own row (`--nav-on`). The drawer is a native modal `dialog`, so focus, Esc and tap-outside work. The current item has `aria-current=page`.
- **Composer:** one row (add, prompt, model, send). `growPrompt()` adds `.tall` when the text needs a second line or a file is attached; then the text sits above the buttons. Send is quiet while the prompt is empty. Enter sends, Shift+Enter adds a line, and Enter that confirms an input method does nothing.
- **Model menu:** opened from the header or composer; it loads the models of the current connection by itself, then lists the other saved providers.
- **Menu:** `openMenu()` fills the `#menu` dialog and places it next to the button. Used by the add button (open a file, create Word/Excel/PowerPoint/PDF) and the connection button.
- **Messages:** user text in a right-aligned bubble, shown exactly as typed. Replies sit directly on the canvas; `src/markdown.js` turns headings, bold, lists, tables and code into elements, never into HTML, with a copy button below. The question shows at once with three dots; if the request fails or is stopped the text returns to the composer.
- **Feedback:** one polite status region, sticky at the top of the content, with a close button.
- **Consent:** states how many items go to which address. Changing file, scope, provider or key clears it.
- **Before/after review:** each change shows labelled **Trước** and **Sau** blocks. A proposal is not an edit until it is applied, and an applied edit is not a saved file.
- **Provider form:** a provider fills in a read-only address; "Khác" makes it editable. The form says that keys are stored unencrypted on this device and has a button that erases all of them.
- **Demo bar:** only on `/demo`; says that the AI is simulated and opens the sample files.

Touch targets are at least 44px. Focus uses a 3px accent outline. Hover styles apply only with `hover: hover`. On a mouse-driven desktop the rail rows are 32px. Motion (drawer slide, menu, message rise, waiting dots) runs only with `prefers-reduced-motion: no-preference`.

## Do's and Don'ts

- Do keep document scope, consent and the Trước/Sau review visible before AI edits are applied.
- Do keep limits and CORS warnings next to the action they concern.
- Do keep provider addresses in `src/providers.js`, so a stored value cannot redirect a provider's key.
- Don't call browser storage a Keychain or say that it is encrypted.
- Don't treat a model name in the header or a model list as proof that chat works.
- Don't claim OCR, original PDF text editing, formula calculation or faithful Office layout.
- Don't claim real-iPhone verification: tests run on Playwright WebKit for Windows.
