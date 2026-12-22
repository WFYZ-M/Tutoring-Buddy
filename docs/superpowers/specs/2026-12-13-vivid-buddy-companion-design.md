# Vivid & Interactive Buddy Companion Design

**Date:** 2026-12-13  
**Project:** Tutoring Buddy (`D:\program\TutoringBuddy`)  
**Status:** Approved to implement

## 1. Intent & Why

Tutoring Buddy already ships 28 high-resolution (480×480 / 640×640) transparent-background character illustrations (`turtle` and `piggy`, 14 states each + animated `thunder_thinking.gif`), yet `BuddyCompanion.tsx` currently clips them into a tiny 40–50px circular avatar badge with zero motion, silent event transitions, and a minimal 4-button menu.

The goal is to transform the assistant into a **vivid, expressive, three-dimensional companion** that feels genuinely alive beside the tutor—with rich physical motion, distinct Turtle/Piggy personalities and duo banter, tactile two-way interaction, practical tutoring micro-tools, and thorough customization (size, style, opacity, accessories, nicknames, behavior, sound, and true free positioning)—while staying respectful of the workspace, all 34 themes, bilingual (`zh`/`en`) copy, and reduced-motion preferences.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Visual liberation & life**: Render transparent cutouts natively with adaptive ground shadow (keeping the circular badge as a selectable appearance), plus breathing, hover peek/hop, drag tilt, squash-and-stretch landing, particle bursts, and dark-theme soft halo.
- **Distinct 3D persona**: Differentiate Turtle (calm, methodical, detail-minded) and Piggy (energetic, warm, encouraging) across all 14 workspace events, time-of-day greetings, view/theme/privacy reactions, pet/poke combos, and staggered Duo banter dialogues.
- **Rich two-way interaction**:
  - Direct tactile gestures: pet/poke with combo easter eggs, wake-from-nap reaction, right-click quick actions, customizable double-click action, and drag-and-drop file archiving directly onto the buddy when a student is active.
  - Upgraded `BuddyActionCard`: character header (nickname, live mood, positive-only bond level), emotion actions (pet, cheer, feed snack, switch look), live Today Briefing strip (today's lessons + active student reminders), mini Prep Pomodoro timer, inline size slider + quick toggles, and one-line character chat (reuses configured LLM API via `chatWithBuddy`, with rich local persona fallback when offline/unconfigured).
- **Comprehensive customization**: Continuous size slider (`48px–152px` + presets), Cutout vs Badge appearance, idle opacity (`45%–100%`, full on hover), SVG accessories, custom nicknames, motion level (`lively`/`gentle`/`still`), chattiness (`chatty`/`balanced`/`events`/`silent`), edge peek, edge snap (left/right/bottom) vs true persisted free position, position lock, gentle bottom stroll (opt-in), optional soft Web Audio interaction sounds, and an interactive **Expression Theater** live preview inside Settings.

### Non-Goals
- No third-party animation/physics/audio npm packages (stay zero-dependency using CSS keyframes, React state, SVG, and Web Audio API).
- No punishing Tamagotchi decay mechanics (bond XP is purely positive and never decreases).
- No hardcoded hex/rgb colors in React components (use theme CSS variables exclusively per `AGENTS.md`).

### Anti-Goals
- Must never obscure modals, inputs, titlebar, sidebar, quick-notes bar, or mobile bottom nav.
- Must never spam speech bubbles while typing or when chattiness is set to `silent`.
- Must never break existing smoke tests (`[data-buddy-companion]`, `data-buddy-mode`, `[role="radio"][data-buddy-mode="..."]`).

## 3. Aesthetic Brief (Distinctive AI Design)

- **Target user & task**: 1-on-1 private tutors managing students, lessons, scores, materials, and bookkeeping daily.
- **Target feeling**: Warm desk-side companion—playful and alive like a storybook studio mascot, yet calm and refined enough to harmonize with mineral/Morandi/obsidian themes.
- **Visual metaphor**: A paper-cut desk figurine resting on the workspace ledge (ground shadow, subtle breathing, edge peek, tiny studio accessories) paired with an editorial frosted glass note card (`--bg-card`, `--card-blur`, `--border-subtle`).
- **Color & typography**: 100% theme CSS variables (`--accent`, `--accent-soft`, `--accent-border`, `--bg-card`, `--bg-card-inner`, `--text-primary`, `--text-secondary`, `--text-muted`, `--positive`, `--alert`, `--info`).
- **Avoid**: Cluttered neon gamification, oversized opaque circular frames by default, jarring jump cuts without transitions, or persistent obstructive overlays.

## 4. Architecture & Module Decomposition

1. **Shared Types & Persistence** (`src/shared/types.ts`, `src/main/db.ts`, `src/shared/platform.ts`, `src/renderer/state/TutorContext.tsx`):
   - Extend `UiSettings` with validated defaults & clamping for all new buddy preferences.
   - Add `chatWithBuddy(input: BuddyChatInput): Promise<BuddyChatResult>` to `TutorBuddyApi`, `preload/index.ts`, `main/ipc.ts`, `main/llm.ts`, and `shared/platform.ts`.
2. **Buddy Domain Modules** (`src/renderer/components/common/buddy/`):
   - `buddyPersona.ts`: Bilingual persona scripts for Turtle, Piggy, and Duo banter; 14-event reaction banks; mood & bond level helpers; local fallback chat responder.
   - `buddyAudio.ts`: Ultra-soft Web Audio synthesizer (`pet`, `poke`, `celebrate`, `coin`, `chime`, `pop`, `snore`).
   - `buddyVisuals.tsx`: `BuddySprite`, `BuddyAccessoryOverlay` (6 SVG accessories), `BuddyParticles`, `BuddySpeechBubble` (single + staggered Duo banter).
   - `BuddyActionCard.tsx`: Interactive card with mood/bond header, quick emotions, today briefing, mini Pomodoro timer, inline size & lock/sound controls, and one-line chat.
3. **Companion Runtime & Styles**:
   - `src/renderer/styles/buddy.css`: Dedicated keyframes & theme-aware visual treatments, imported in `src/renderer/main.tsx`.
   - `src/renderer/components/common/BuddyCompanion.tsx`: Safe-box layout, left/right/bottom snap + true free positioning, edge peek, optional gentle stroll, drag tilt & landing squish, pointer micro-follow, pet/poke combo gestures, file-drop archiving, proactive care reminders, and Pomodoro integration.
4. **Settings Experience**:
   - `src/renderer/components/settings/BuddySection.tsx`: Live interactive Expression Theater stage + organized settings rows for all new controls.

## 5. Verification Plan

1. Unit tests (`tests/buddy-engine.test.ts` + extended `tests/db-and-files.test.ts`) covering settings normalization/clamping, persona selection, bond leveling, and local fallback chat.
2. `pnpm typecheck` (`tsc --noEmit`) — zero errors.
3. `pnpm test` — all tests pass.
4. `pnpm build` — clean Electron + Renderer production build.
5. Live app launch & screenshot inspection (both workspace view with cutout buddy + action card + speech bubble and Settings → Buddy section), followed by visual review refinements if needed.
