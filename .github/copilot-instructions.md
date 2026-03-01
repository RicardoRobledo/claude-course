# Project Guidelines

## Code Style

- **TypeScript strict mode** - all code must type-check with `strict: true`
- **Functional components only** - no class components; use hooks for state/effects
- **`"use client"`** directive required at top of client components
- **`"use server"`** directive required at top of server action files
- **Import alias**: use `@/*` for all `src/` imports (e.g., `@/components/ui/button`)
- **Import order**: external libs → `@/components` → `@/lib` → local types
- **Naming**: PascalCase components (`ChatInterface.tsx`), kebab-case utilities (`file-system.ts`)
- **Comments**: Only for complex logic—skip obvious code

Reference patterns: [ChatInterface.tsx](src/components/chat/ChatInterface.tsx), [file-system.ts](src/lib/file-system.ts)

## Architecture

- **Chat flow**: `ChatInterface` → `useChat()` hook (wraps Vercel AI SDK) → `/api/chat/route.ts` streams responses
- **File system**: `VirtualFileSystem` class manages in-memory files; `FileSystemContext` provides React integration with `handleToolCall()` for AI tools
- **Preview**: [PreviewFrame.tsx](src/components/preview/PreviewFrame.tsx) transforms JSX via Babel and runs client-side with blob URLs
- **Auth**: JWT sessions via `jose` in [auth.ts](src/lib/auth.ts); use `getSession()` server-side
- **Database**: Prisma with SQLite; schema in [prisma/schema.prisma](prisma/schema.prisma), singleton in [prisma.ts](src/lib/prisma.ts)

## Build and Test

```bash
npm run setup    # Install deps + Prisma generate + migrate
npm run dev      # Turbopack dev server at localhost:3000
npm test         # Vitest test runner
npm run db:reset # Reset database
```

## Project Conventions

### UI Components ([src/components/ui/](src/components/ui/))
shadcn/ui pattern with CVA variants and Radix primitives. All styling via Tailwind—no inline styles.

### Server Actions ([src/actions/](src/actions/))
Return `{ success: boolean, error?: string }`. Use `revalidatePath()` for cache invalidation.

### Context Providers ([src/lib/contexts/](src/lib/contexts/))
`XYZProvider` + `useXYZ()` pairs. Context throws error if used outside provider.

### AI Tools ([src/lib/tools/](src/lib/tools/))
Factory functions like `buildStrReplaceTool(fileSystem)` with Zod schemas for validation.

### Testing Patterns
- Mock dependencies: `vi.mock("@/lib/contexts/chat-context", () => ({...}))`
- Use `@testing-library/react` with `userEvent` for interactions
- Example: [ChatInterface.test.tsx](src/components/chat/__tests__/ChatInterface.test.tsx)

## Critical Paths

- **VirtualFileSystem paths always start with `/`** - the class normalizes all paths
- **Projects store `messages` and `data` as JSON strings** in the database
- **AI tool calls trigger re-renders** via `FileSystemContext.refreshTrigger`
- **API routes require `maxDuration`** for long AI responses (currently 120s)
