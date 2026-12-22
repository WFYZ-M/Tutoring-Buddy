# Vivid & Interactive Buddy Companion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade Tutoring Buddy's floating mascot (`小乌龟` / `小猪` / `双宠`) into a vivid, expressive, customizable companion with transparent cutout rendering, spring/breathing physics, dual-character persona & banter, rich interactive tools (briefing, Pomodoro, file-drop archive, one-line AI/local chat), and comprehensive Settings controls.

**Architecture:** Extend `UiSettings` and IPC (`chatWithBuddy`) across Electron main, preload, SQLite, and web/mobile platform adapter; split Buddy logic into cohesive modules under `src/renderer/components/common/buddy/` plus `src/renderer/styles/buddy.css`; upgrade `BuddyCompanion.tsx` and `BuddySection.tsx` without introducing new dependencies.

**Tech Stack:** Electron 35, React 19, TypeScript 5.8, Tailwind CSS 3, SQLite (`node:sqlite`), Web Audio API, Node test runner (`tsx --test`).

**Spec:** `docs/superpowers/specs/2026-12-13-vivid-buddy-companion-design.md`

## Global Constraints

- NEVER hardcode hex/rgb colors in React components; use theme CSS variables exclusively.
- Bilingual (`zh` / `en`) copy everywhere via `t(zh, en)` or `locale`.
- Zero new npm dependencies.
- Preserve existing smoke-test selectors: `[data-buddy-companion]`, `data-buddy-mode`, `[role="radio"][data-buddy-mode="..."]`.
- Respect `prefers-reduced-motion: reduce` and mobile safe areas (`mobile.css`).
- Run `pnpm typecheck` and `pnpm test` cleanly before completion.

## Review Focus

- Corrupt or partial persisted `ui_settings` JSON (e.g., out-of-range `buddySize`, invalid `buddyAccessory`, malformed `buddyFreePos`) must cleanly clamp/fallback in both `db.ts` and `platform.ts`.
- Dragging with `buddySnapEnabled: false` must persist `buddyFreePos` relative ratios and keep the mascot inside the safe box after window resize.
- Opening modals or typing inside inputs must suppress unsolicited idle chatter bubbles so the companion never interrupts text entry.
- Dropping files onto the buddy when no student is active or with empty file list must show a friendly guidance bubble without throwing.
- Calling `chatWithBuddy` with no configured API profile or network failure must return a graceful, in-character local fallback reply instead of an unhandled rejection.

---

### Task 1: Shared Types, Settings Persistence & `chatWithBuddy` Backend

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/main/db.ts`
- Modify: `src/main/llm.ts`
- Modify: `src/main/ipc.ts`
- Modify: `src/preload/index.ts`
- Modify: `src/shared/platform.ts`
- Modify: `src/renderer/state/TutorContext.tsx`
- Test: `tests/db-and-files.test.ts`

- [ ] **Step 1:** Add Buddy types (`BuddyAppearance`, `BuddyMotionLevel`, `BuddyChattiness`, `BuddyDoubleClickAction`, `BuddyAccessory`, `BuddyFreePosition`, `BuddyNicknames`, `BuddyChatInput`, `BuddyChatResult`) and extend `UiSettings` and `TutorBuddyApi` in `src/shared/types.ts`.
- [ ] **Step 2:** Update `DEFAULT_SETTINGS`, `getSettings()`, and `updateSettings()` in `src/main/db.ts` with clamping/validation for all new buddy fields (preserving backward compatibility for existing DBs).
- [ ] **Step 3:** Add `chatWithBuddyWithAi(...)` in `src/main/llm.ts`, register `tb:chatWithBuddy` in `src/main/ipc.ts`, expose `chatWithBuddy` in `src/preload/index.ts`, and mirror defaults/sanitization/fallback in `src/shared/platform.ts` and `src/renderer/state/TutorContext.tsx`.
- [ ] **Step 4:** Add unit tests in `tests/db-and-files.test.ts` verifying persistence and clamping of all new buddy settings; run `pnpm test` and `pnpm typecheck`.

### Task 2: Buddy Persona, Audio Engine & Visual Primitives

**Files:**
- Create: `src/renderer/components/common/buddy/buddyPersona.ts`
- Create: `src/renderer/components/common/buddy/buddyAudio.ts`
- Create: `src/renderer/components/common/buddy/buddyVisuals.tsx`
- Create: `src/renderer/styles/buddy.css`
- Modify: `src/renderer/main.tsx`
- Test: `tests/buddy-engine.test.ts`

- [ ] **Step 1:** Write `buddyPersona.ts` with rich bilingual dialogue pools for Turtle, Piggy, and Duo staggered banter across all 14 `BuddyEventType` states, time-of-day greetings, view reactions, theme/privacy reactions, pet/poke combos, nap wake-up, Pomodoro events, bond level progression (`getBondLevel`), mood derivation (`deriveBuddyMood`), and offline `buildLocalBuddyReply`.
- [ ] **Step 2:** Write `buddyAudio.ts` using Web Audio API (`playBuddySound`) with safe no-op guard.
- [ ] **Step 3:** Write `buddyVisuals.tsx` (`BuddySprite`, `BuddyAccessoryOverlay` for 6 SVG accessories, `BuddyParticles`, `BuddySpeechBubble` with staggered Duo banter support) and `src/renderer/styles/buddy.css`, imported in `src/renderer/main.tsx`.
- [ ] **Step 4:** Create `tests/buddy-engine.test.ts` testing bond XP/level thresholds, event dialogue resolution for all 14 states across `turtle`/`piggy`/`duo` in both `zh`/`en`, combo easter eggs, and local chat replies; run `pnpm test`.

### Task 3: Upgraded `BuddyActionCard` & Vivid `BuddyCompanion`

**Files:**
- Create: `src/renderer/components/common/buddy/BuddyActionCard.tsx`
- Modify: `src/renderer/components/common/BuddyCompanion.tsx`
- Modify: `src/renderer/styles/mobile.css`

- [ ] **Step 1:** Implement `BuddyActionCard.tsx` featuring character mood & bond header, emotion actions (pet, cheer, snack, switch look), live Today Briefing strip (today's lessons + active student reminders), mini Prep Pomodoro timer, quick inline size slider + lock/sound/snooze controls, and one-line character chat input.
- [ ] **Step 2:** Upgrade `BuddyCompanion.tsx` with transparent cutout rendering, dynamic sizing (`buddySize`), idle opacity, edge peek, left/right/bottom snap + true persisted free positioning (`buddyFreePos`), velocity-based drag tilt + landing squish, subtle hover follow, pet/poke combo tracking, file-drop archiving to active student, optional gentle stroll, proactive care reminders, view/theme/privacy reactions, and Duo staggered banter.
- [ ] **Step 3:** Refine `src/renderer/styles/mobile.css` so custom buddy size, speech bubbles, and the upgraded action card stay cleanly bounded on narrow screens.

### Task 4: Settings `BuddySection` Live Expression Theater & Controls

**Files:**
- Modify: `src/renderer/components/settings/BuddySection.tsx`

- [ ] **Step 1:** Add an interactive Live Preview & Expression Theater stage at the top of `BuddySection.tsx` (shows current mode, appearance, accessory, nickname, bond badge, and lets the user click any of the 14 poses or "Poke / Pet" to preview animations & lines immediately).
- [ ] **Step 2:** Organize all settings cleanly into Appearance (mode, cutout/badge, size slider + S/M/L/XL presets, opacity slider, accessories, custom nicknames), Behavior & Motion (motion level, chattiness, double-click action, edge peek, snap, lock, stroll, event reactions, nap, sound), and Reset/Snooze controls while preserving `[role="radio"][data-buddy-mode="..."]`.

### Task 5: Workspace Context Hooks & Verification

**Files:**
- Modify: `src/renderer/state/TutorContext.tsx` (if needed for bond XP bump on buddy events & theme/privacy notifications)
- Verify: `pnpm typecheck`, `pnpm test`, `pnpm build`, live Electron screenshot capture & visual review.

- [ ] **Step 1:** Wire positive bond XP growth on key workspace buddy events and ensure `TutorContext` exposes `todayLessons` or lightweight buddy context cleanly.
- [ ] **Step 2:** Run `pnpm typecheck`, `pnpm test`, and `pnpm build`.
- [ ] **Step 3:** Launch the app / render screenshots of the workspace (cutout buddy + speech bubble + action card) and Settings → Buddy section, inspect visually via a fresh reviewer subagent (per `distinctive-ai-design`), polish any visual flaws found, and re-verify cleanly.
