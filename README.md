# Upside Down Chess

**Play:** https://adiotec.github.io/upside-down-chess/

The board is flipped: White's pieces start on rank 8 with pawns on rank 7, Black's on rank 1 with pawns on rank 2.
Pawns still move forward, so every pawn starts one step from promotion. No double step, no en passant,
castling along your own back rank. Regular chess is built in too.

## Stack
- **Web:** React + TypeScript + Vite, hosted free on GitHub Pages.
- **Backend:** Supabase (Postgres + Realtime). All game changes go through database functions that enforce
  turn order and server-side clocks; browsers can only read games.
- **Rules engine:** `src/engine/` — pure TypeScript, no UI, reusable for bots, an Expo app, or a server.
  Variants are data (`src/engine/variants.ts`), so new modes plug in without rewrites.

## Develop
```bash
npm install
cp .env.example .env.local   # fill in Supabase URL + anon key for online play
npm run dev                  # http://localhost:5173
npx vitest run               # rules engine tests (includes standard-chess perft checks)
```

## Database
Run each file in `supabase/migrations/` once, in order, in the Supabase SQL Editor. They are safe to re-run.
- `0001_online_games.sql`: games, players, clocks
- `0002_feedback.sql`: the "Report a bug" inbox (read it in Table Editor → feedback)
- `0003_increments.sql`: time increments (3+2, 5+3, …)

## Roadmap
1. ✅ Play a friend by link, live, 30-minute clocks, guests welcome
2. Accounts (email, Google, Apple), profiles, separate ratings for Upside Down and Regular
3. Friends list, invites, in-game chat with emojis
4. Bots: easy / medium / hard / expert
5. Arcade mode: capture animations, sound packs, more variants
