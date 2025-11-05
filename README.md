# Tradio

Tradio combines a Vite/React front end with a lightweight Playwright-driven automation server to produce Gemini-powered technical analysis reports. Supply a trading pair and the app captures fresh TradingView screenshots across multiple timeframes, runs them through Gemini, and returns structured entries, risk-to-reward suggestions, market news, and activity logs.

## Features
- Multi-timeframe TradingView screenshot capture (1m, 15m, 1h, 4h, 1d) powered by a local Playwright automation service
- Gemini-generated trade breakdowns with risk/reward alignment, actionable entries, and timeline-style flow logs
- Automated market sentiment summaries backed by grounded source links
- Analysis history with quick-restore to revisit earlier reads on a pair
- Optional chart image analyzer for ad-hoc uploads (Gemini Vision)
- Runs entirely locally once you supply API credentials—ideal for experimentation or extending into your own trading stack

## Architecture
- `App.tsx` and `components/*`: React UI built with Tailwind-esque utility classes for layout, forms, history, and result rendering.
- `services/tradingViewAutomation.ts`: Client for the automation server that fetches fresh chart imagery for the selected pair/timeframes.
- `services/geminiService.ts`: Gemini integrations for multi-timeframe analysis, market news retrieval, and optional image analysis.
- `automation/server.mjs`: Express + Playwright gateway that launches Chromium, opens TradingView, dismisses overlays, and screenshots charts on demand.
- `types.ts`: Shared TypeScript models describing analysis payloads for consistent rendering.

## Prerequisites
- Node.js 20+
- A Google Gemini API key with access to `gemini-2.5-pro` and `gemini-2.5-flash`
- Chromium dependencies for Playwright (install via `npx playwright install chromium`)
- TradingView accessibility from the machine running the automation server (public site access)

## Quick Start
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy the environment template and fill it in:
   ```bash
   cp .env.example .env
   ```
   Required values:
   - `VITE_GEMINI_API_KEY`: Gemini API key used by the front end and automation calls.
   - `VITE_AUTOMATION_API_URL`: Base URL for the automation server (`http://localhost:4000` when running locally).
3. Install Playwright’s Chromium bundle:
   ```bash
   npx playwright install chromium
   ```
4. Start both the automation server and Vite dev server (runs on ports 4000+ and 5173 by default):
   ```bash
   npm run start
   ```
   Use `npm run automation` and `npm run dev` separately if you prefer dedicated terminals.

Once the dev server is up, open the URL shown in the console (typically `http://localhost:5173`) to start analyzing pairs in Tradio.

## Environment Variables
| Variable | Location | Description |
| --- | --- | --- |
| `VITE_GEMINI_API_KEY` | Front end | Required Gemini key used for chart, news, and image analysis. |
| `VITE_AUTOMATION_API_URL` | Front end | Points to the automation service (`http://localhost:4000` by default). |
| `AUTOMATION_PORT` | Automation server | Override the default 4000 port if needed. |
| `TRADINGVIEW_SYMBOL_PREFIX` | Automation server | TradingView broker prefix (defaults to `OANDA`). |
| `PLAYWRIGHT_HEADFUL` | Automation server | Set to `true` to run Chromium with a visible window for debugging. |

Values prefixed with `VITE_` must exist in `.env` (for dev) or `.env.production` (for builds) so Vite can expose them to the browser bundle. Server-specific vars (like `AUTOMATION_PORT`) can live in your shell environment or a `.env.local` consumed by `automation/server.mjs`.

## Useful Scripts
| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite dev server only. |
| `npm run automation` | Launches the Playwright automation service. |
| `npm run start` | Runs automation + dev concurrently (handy during development). |
| `npm run build` | Produces a production build under `dist/`. |
| `npm run preview` | Serves the built assets for a final manual check. |

## Troubleshooting
- **Automation server cannot connect to TradingView**: Ensure TradingView is reachable and check any corporate/VPN firewalls. Adjust `TRADINGVIEW_SYMBOL_PREFIX` if your broker requires a different prefix.
- **Playwright browser fails to launch**: Run `npx playwright install chromium` again and confirm required system packages (fonts, libatk, etc.) are present.
- **Gemini errors about missing credentials**: Double-check `VITE_GEMINI_API_KEY` in your `.env` and restart the dev server after changes.
- **Port conflicts**: When 4000 is occupied the automation server automatically increments until a free port is found; update `VITE_AUTOMATION_API_URL` to match.

## Roadmap Ideas
- Persist analysis history beyond the current session (e.g., IndexedDB).
- Add alerts/notifications around decision notes when significant changes occur.
- Integrate alternative data sources for sentiment alongside Gemini-generated news.

Pull requests and experimentation are welcome—Tradio is designed to be extended into your own trading automation workflows.
