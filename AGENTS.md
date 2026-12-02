# Tutoring Buddy — Agent Development Rules

1. **UI & Theme Rules (`.agents/rules/ui-style.md` & `src/renderer/styles/themes.css`)**:
   - NEVER hardcode hex/rgb colors in React components. Always use CSS variables (`var(--bg-card)`, `var(--bg-card-inner)`, `var(--text-primary)`, `var(--text-secondary)`, `var(--text-muted)`, `var(--accent)`, `var(--positive)`, `var(--alert)`, `var(--info)`, `var(--border-subtle)`, `var(--sec-basic)`, `var(--sec-persona)`, `var(--chart-line)`, `var(--sec-calendar)`, `var(--sec-weakness)`, `var(--sec-ledger)`) and shared classes (`.card-surface`, `.card-inner`, `.btn-primary`, `.btn-ghost`, `.input-dark`, `.pill`, `.pill-positive`, `.pill-alert`, `.pill-info`, `.pill-accent`, `.pill-neutral`, `.accordion-item`, `.accordion-header`, `.accordion-body`, `.memo-card`).
   - Reference `reference/tutoring_buddy_prototype.html` for exact visual layout, badges, spacing, and interactions.
   - Student Persona & Parent Persona inside `PersonaPanel` MUST be stacked in a **single vertical column** (student on top, parent below), never side-by-side.
2. **Data & IPC Contract (`src/shared/types.ts` & `src/renderer/state/TutorContext.tsx`)**:
   - Call backend exclusively through `window.tutorApi.*` and state helpers from `useTutor()`.
   - Database stores relative file paths only (`files/{student_code}_{name}/...`).
3. **Verification**:
   - Run `pnpm typecheck` (`tsc --noEmit`) before completing work to guarantee zero TypeScript errors.
