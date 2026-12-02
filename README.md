# Habit Island 🌿

Build gentle daily rituals and watch your living island bloom.

Habit Island is a calm, botanical habit tracker built with **React 19**, **TypeScript**, **Vite**, and **Supabase** (with Realtime sync + a local Demo Sanctuary mode).

## Features

- **Living Animated Island Canvas**: High-DPI 2D canvas sanctuary with 9 visual evolution stages (Quiet Atoll → Lighthouse Paradise), Dawn / Day / Sunset / Night skies, **4 Biomes** (Emerald Cove, Sakura Spring, Autumn Maple, Winter Frost), **Weather effects** (Clear, Gentle Rain, Firefly Mist), **5 animated Wildlife Companions** (Shore Turtle, Meadow Fox, Lantern Owl, Lagoon Whale, Sanctuary Deer), celebration particle bursts, and **PNG Postcard export**.
- **Routines, Multi-Step Targets & Custom Schedules**: Organize habits by **Morning / Afternoon / Evening / Anytime**, set multi-step daily targets (e.g., `3×` water check-ins), add tiny cues/intentions, reorder habits, filter by status or routine, and inspect any habit's **interactive 30-day calendar modal**.
- **Focus Timer & Ambient Island Soundscapes**: Built-in 5/10/15/25-minute focus timer paired with synthesized Web Audio soundscapes (**Ocean Waves**, **Soft Rain**, **Island Breeze**) and gentle chimes.
- **Daily Reflection Journal & Streak Shields**: Record your daily mood and reflection note per date, earn **Streak Shields** (1 every 7 check-ins, up to 3 held), and apply them to protect your streak on rest days.
- **Streaks, 90-Day Heatmap & Milestones**: Schedule-aware and shield-aware streaks, interactive 13-week garden heatmap, 8-week day-of-week rhythm chart, 30-day per-habit consistency bars, mood reflection log, and unlockable milestones.
- **Keyboard Shortcuts, Data Export & Demo Mode**: Press `N` (new habit), `1–4` (switch tabs), `← / →` (step dates), or `?` (shortcuts guide). Export backups as JSON or CSV anytime, or explore immediately via **Preview Demo Island**.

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
