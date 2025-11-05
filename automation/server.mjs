import express from 'express';
import cors from 'cors';
import { chromium } from 'playwright';

const PORT = Number(process.env.AUTOMATION_PORT || 4000);
const SYMBOL_PREFIX = process.env.TRADINGVIEW_SYMBOL_PREFIX || 'OANDA';
const SUPPORTED_TIMEFRAMES = ['1m', '15m', '1h', '4h', '1d'];

const TIMEFRAME_INTERVALS = {
  '1m': '1',
  '15m': '15',
  '1h': '60',
  '4h': '240',
  '1d': 'D',
};

let browserInstance;

const launchBrowser = async () => chromium.launch({
  headless: process.env.PLAYWRIGHT_HEADFUL !== 'true',
});

const getBrowser = async () => {
  if (!browserInstance || (typeof browserInstance.isConnected === 'function' && !browserInstance.isConnected())) {
    if (browserInstance && typeof browserInstance.close === 'function') {
      await browserInstance.close().catch(() => {});
    }
    browserInstance = await launchBrowser();
  }
  return browserInstance;
};

const closeBrowserOnExit = () => {
  const shutdown = async () => {
    if (browserInstance) {
      await browserInstance.close().catch(() => {});
      browserInstance = null;
    }
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

const normaliseSymbol = (coinPair) => {
  if (!coinPair) return '';
  const [base, quote] = coinPair.split('/');
  if (!base || !quote) {
    return coinPair.replace(/[^A-Za-z0-9:_-]/g, '').toUpperCase();
  }
  return `${base}${quote}`.toUpperCase();
};

const tradingViewUrl = (symbol, timeframe) => {
  const interval = TIMEFRAME_INTERVALS[timeframe] || TIMEFRAME_INTERVALS['1h'];
  return `https://www.tradingview.com/chart/?symbol=${SYMBOL_PREFIX}:${symbol}&interval=${interval}`;
};

const dismissOverlays = async (page) => {
  const selectors = [
    'button[aria-label="Close"]',
    'button[data-name="close"]',
    'button[class*="close-button"]',
    '[data-name="button-close"]',
    'button[id*="dismiss"]',
  ];

  for (const selector of selectors) {
    const elements = await page.$$(selector);
    for (const element of elements) {
      try {
        await element.click({ force: true, timeout: 500 });
      } catch {
        // ignore
      }
    }
  }
};

const captureTradingViewScreenshots = async (coinPair, timeframes) => {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();

  const symbol = normaliseSymbol(coinPair);
  const images = {};
  const urls = {};

  try {
    for (const timeframe of timeframes) {
      const url = tradingViewUrl(symbol, timeframe);
      urls[timeframe] = url;
      console.log(`[automation] Navigating to ${url} for ${timeframe} screenshot`);

      await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
      await dismissOverlays(page);
      await page.waitForTimeout(3500);

      const chartLocator = page.locator('div[data-name="chart-container"]');
      const exists = await chartLocator.count();

      const screenshotBuffer = exists
        ? await chartLocator.first().screenshot({ type: 'png' })
        : await page.screenshot({ fullPage: false, type: 'png' });

      images[timeframe] = screenshotBuffer.toString('base64');
    }
  } catch (error) {
    if (error.message?.includes('Target page, context or browser has been closed')) {
      await browser.close().catch(() => {});
      browserInstance = null;
    }
    throw error;
  } finally {
    await context.close().catch(() => {});
  }

  return {
    capturedAt: new Date().toISOString(),
    images,
    urls,
  };
};

const ensureValidTimeframes = (timeframes) => {
  if (!timeframes || !timeframes.length) {
    return SUPPORTED_TIMEFRAMES;
  }
  const filtered = timeframes.filter((tf) => SUPPORTED_TIMEFRAMES.includes(tf));
  if (!filtered.length) {
    throw new Error(`Unsupported timeframe requested. Supported: ${SUPPORTED_TIMEFRAMES.join(', ')}`);
  }
  return filtered;
};

const startServer = async () => {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/screenshots', async (req, res) => {
    try {
      const symbol = req.query.symbol;
      if (!symbol || typeof symbol !== 'string') {
        return res.status(400).json({ error: 'symbol query parameter is required (e.g., BTC/USDT)' });
      }

      const requestedTimeframes = typeof req.query.timeframes === 'string'
        ? req.query.timeframes.split(',').map((tf) => tf.trim())
        : [];

      const timeframes = ensureValidTimeframes(requestedTimeframes);

      const payload = await captureTradingViewScreenshots(symbol, timeframes);
      res.json(payload);
    } catch (error) {
      console.error('[automation] Failed to capture screenshots', error);
      res.status(500).json({ error: error?.message || 'Failed to capture TradingView screenshots' });
    }
  });

  const port = await listenWithRetry(app, PORT);
  if (port !== PORT) {
    console.warn(`[automation] Preferred port ${PORT} was busy. Listening on ${port} instead.`);
  } else {
    console.log(`[automation] TradingView automation server listening on port ${port}`);
  }

  closeBrowserOnExit();
};

startServer().catch((error) => {
  console.error('[automation] Failed to start server', error);
  process.exit(1);
});

function listenWithRetry(app, port, remainingRetries = 10) {
  return new Promise((resolve, reject) => {
    const server = app
      .listen(port)
      .once('listening', () => {
        server.removeAllListeners('error');
        resolve(port);
      })
      .once('error', async (error) => {
        server.removeAllListeners('listening');
        if (error.code === 'EADDRINUSE' && remainingRetries > 0) {
          const nextPort = port + 1;
          console.warn(`[automation] Port ${port} busy. Trying ${nextPort}`);
          try {
            const resolvedPort = await listenWithRetry(app, nextPort, remainingRetries - 1);
            resolve(resolvedPort);
            return;
          } catch (retryError) {
            reject(retryError);
            return;
          }
        }
        reject(error);
      });
  });
}
