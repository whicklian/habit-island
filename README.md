# Habit Island 🌿

Build gentle daily rituals and watch your living island bloom.

Habit Island is a calm, botanical habit tracker built with **React 19**, **TypeScript**, **Vite**, and **Supabase** (with Realtime sync + a local Demo Sanctuary mode).

## Features

- **Living Animated Island Canvas**: High-DPI 2D canvas sanctuary with 9 visual evolution stages (Quiet Atoll → Sprouting Meadow → Sapling Grove → Lantern Path → Harbor Cove → Cottage Haven → Blossom Terrace → Waterfall Sanctuary → Lighthouse Paradise), dynamic Dawn / Day / Sunset / Night atmosphere modes, celebration particle bursts on check-in, and Perfect Day rainbows/auroras.
- **Custom Habits & Flexible Schedules**: Personalize habits with curated emojis, nature-inspired accent colors, quick starter templates, and daily or custom weekday schedules. Edit, archive, restore, or permanently delete habits while preserving history.
- **7-Day Calendar Strip & Retroactive Check-in**: Browse recent days and log missed check-ins with local-timezone-safe date handling and automatic midnight rollover.
- **Built-in Habit Focus Timer**: Attach a calm 5/10/15/25-minute timer with an animated progress ring and gentle Web Audio chimes to any habit.
- **Streaks, 90-Day Heatmap & Insights**: Schedule-aware per-habit streaks, overall island streak, interactive 13-week activity heatmap, 8-week day-of-week rhythm chart, and 30-day per-habit consistency bars.
- **Milestones & Evolution Guide**: Track unlockable island badges and upcoming visual landmarks.
- **Data Ownership & Preview Mode**: Export your habit logs as JSON or CSV anytime, or explore immediately via the localStorage-backed **Preview Demo Island** mode.

## Getting Started

1. Configure `.env.local` with your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=your-project-url
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

2. Install dependencies and start the dev server:
   ```bash
   pnpm install
   pnpm dev
   ```

3. Lint and build for production:
   ```bash
   pnpm run lint
   pnpm run build
   ```
