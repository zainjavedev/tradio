# Tradio

Tradio combines a Vite/React front end with a lightweight Node/Express backend that drives Playwright and Google Gemini to produce technical analysis reports. Supply a trading pair and the app captures fresh TradingView screenshots across multiple timeframes, sends them to the backend for Gemini processing, and returns structured entries, risk-to-reward suggestions, market news, and activity logs.
Tradio combines a Vite/React front end with a lightweight Node/Express backend that drives Playwright and Google Gemini to produce technical analysis reports. Supply a trading pair and the app captures fresh TradingView screenshots across multiple timeframes, sends them to the backend for Gemini processing, and returns structured entries, risk-to-reward suggestions, market news, and activity logs.

## Features
- Multi-timeframe TradingView screenshot capture (1m, 15m, 1h, 4h, 1d) powered by a local Playwright backend service
- Backend-hosted Gemini analysis that returns trade breakdowns, pricing cues, and decision notes to the UI
- Multi-timeframe TradingView screenshot capture (1m, 15m, 1h, 4h, 1d) powered by a local Playwright backend service
- Backend-hosted Gemini analysis that returns trade breakdowns, pricing cues, and decision notes to the UI
- Automated market sentiment summaries backed by grounded source links
- Analysis history with quick-restore to revisit earlier reads on a pair
- Optional chart image analyzer for ad-hoc uploads (Gemini Vision)
- Runs entirely locally once you supply API credentials—ideal for experimentation or extending into your own trading stack

## Architecture
- `App.tsx` and `components/*`: React UI built with Tailwind-esque utility classes for layout, forms, history, and result rendering.
- `services/geminiService.ts`: Thin frontend client that talks to the backend for chart analysis, market news, and optional image analysis.
- `backend/server.mjs`: Express + Playwright + Gemini gateway that captures TradingView charts, runs Gemini models, and serves REST endpoints consumed by the UI.
- `services/geminiService.ts`: Thin frontend client that talks to the backend for chart analysis, market news, and optional image analysis.
- `backend/server.mjs`: Express + Playwright + Gemini gateway that captures TradingView charts, runs Gemini models, and serves REST endpoints consumed by the UI.
- `types.ts`: Shared TypeScript models describing analysis payloads for consistent rendering.

## Prerequisites
- Node.js 20+
- A Google Gemini API key with access to `gemini-2.5-pro` and `gemini-2.5-flash`
- Chromium dependencies for Playwright (install via `npx playwright install chromium`)
- TradingView accessibility from the machine running the backend service (public site access)
- TradingView accessibility from the machine running the backend service (public site access)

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
   - `VITE_BACKEND_API_URL`: Base URL for the backend service (`http://localhost:4000` when running locally).
   - `GEMINI_API_KEY`: Gemini API key used by the backend for analysis requests (export in your shell or use a process manager that injects it).
3. Install Playwright’s Chromium bundle:
   ```bash
   npx playwright install chromium
   ```
4. Start both the backend service and Vite dev server (runs on ports 4000+ and 5173 by default):
4. Start both the backend service and Vite dev server (runs on ports 4000+ and 5173 by default):
   ```bash
   npm run start
   ```
   Use `npm run backend` and `npm run dev` separately if you prefer dedicated terminals.

Once the dev server is up, open the URL shown in the console (typically `http://localhost:5173`) to start analyzing pairs in Tradio.

## Environment Variables
| Variable | Location | Description |
| --- | --- | --- |
| `VITE_BACKEND_API_URL` | Front end | Points to the backend service (`http://localhost:4000` by default). |
| `GEMINI_API_KEY` | Backend | Required Gemini key used for chart, news, and image analysis (falls back to `VITE_GEMINI_API_KEY` for compatibility). |
| `BACKEND_PORT` | Backend | Override the default 4000 port if needed (falls back to `AUTOMATION_PORT` for compatibility). |
| `TRADINGVIEW_SYMBOL_PREFIX` | Backend | TradingView broker prefix (defaults to `OANDA`). |
| `PLAYWRIGHT_HEADFUL` | Backend | Set to `true` to run Chromium with a visible window for debugging. |

Values prefixed with `VITE_` must exist in `.env` (for dev) or `.env.production` (for builds) so Vite can expose them to the browser bundle. Server-specific vars (like `BACKEND_PORT` or `GEMINI_API_KEY`) should be exported in your shell environment (consider tools like `direnv` or `dotenv-cli`).

## Useful Scripts
| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite dev server only. |
| `npm run backend` | Launches the backend Playwright/Gemini service. |
| `npm run start` | Runs backend + dev concurrently (handy during development). |
| `npm run backend` | Launches the backend Playwright/Gemini service. |
| `npm run start` | Runs backend + dev concurrently (handy during development). |
| `npm run build` | Produces a production build under `dist/`. |
| `npm run preview` | Serves the built assets for a final manual check. |

## Troubleshooting
- **Backend cannot connect to TradingView**: Ensure TradingView is reachable and check any corporate/VPN firewalls. Adjust `TRADINGVIEW_SYMBOL_PREFIX` if your broker requires a different prefix.
- **Backend cannot connect to TradingView**: Ensure TradingView is reachable and check any corporate/VPN firewalls. Adjust `TRADINGVIEW_SYMBOL_PREFIX` if your broker requires a different prefix.
- **Playwright browser fails to launch**: Run `npx playwright install chromium` again and confirm required system packages (fonts, libatk, etc.) are present.
- **Gemini errors about missing credentials**: Export `GEMINI_API_KEY` before starting the backend service (e.g., `GEMINI_API_KEY=... npm run backend`).
- **Port conflicts**: When 4000 is occupied the backend automatically increments until a free port is found; update `VITE_BACKEND_API_URL` to match.

## Roadmap Ideas
- Persist analysis history beyond the current session (e.g., IndexedDB).
- Add alerts/notifications around decision notes when significant changes occur.
- Integrate alternative data sources for sentiment alongside Gemini-generated news.

Pull requests and experimentation are welcome—Tradio is designed to be extended into your own trading automation workflows.
