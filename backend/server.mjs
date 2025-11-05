import express from 'express';
import cors from 'cors';
import { chromium } from 'playwright';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.BACKEND_PORT || process.env.AUTOMATION_PORT || 4000);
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

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.warn('[backend] GEMINI_API_KEY is not configured. Gemini endpoints will fail until it is set.');
}

const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    analyses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timeframe: { type: Type.STRING },
          trend: { type: Type.STRING },
          signal: { type: Type.STRING },
          entry: { type: Type.STRING },
          sl: { type: Type.STRING },
          tp: { type: Type.STRING },
          rr: { type: Type.STRING },
          whenToTrade: { type: Type.STRING },
          rsi: { type: Type.STRING },
          rsiDirection: { type: Type.STRING },
          tradeAction: { type: Type.STRING },
        },
        required: ['timeframe', 'trend', 'signal', 'entry', 'sl', 'tp', 'rr', 'whenToTrade', 'rsi', 'rsiDirection', 'tradeAction'],
      },
    },
    possibleEntries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING },
          timing: { type: Type.STRING },
          entry: { type: Type.STRING },
          sl: { type: Type.STRING },
          tp: { type: Type.STRING },
          rr: { type: Type.STRING },
          conditions: { type: Type.STRING },
        },
        required: ['action', 'timing', 'entry', 'sl', 'tp', 'rr', 'conditions'],
      },
    },
    decisionNote: {
      type: Type.STRING,
    },
  },
  required: ['analyses', 'possibleEntries', 'decisionNote'],
};

const ensureGeminiClient = () => {
  if (!ai) {
    throw new Error('Gemini client is not configured. Set GEMINI_API_KEY for the backend.');
  }
  return ai;
};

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
      console.log(`[backend] Navigating to ${url} for ${timeframe} screenshot`);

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

const asDataUrl = (base64, mimeType = 'image/png') => `data:${mimeType};base64,${base64}`;

const resolveErrorMessage = (error, fallback) => {
  if (error instanceof Error) {
    return error.message || fallback;
  }
  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }
  return fallback;
};

const runTradingAnalysis = async ({ coinPair, riskReward, timeframes }) => {
  const client = ensureGeminiClient();
  if (!coinPair || typeof coinPair !== 'string') {
    throw new Error('coinPair is required.');
  }

  const numericRiskReward = Number(riskReward);
  const effectiveRiskReward = Number.isFinite(numericRiskReward) && numericRiskReward > 0
    ? numericRiskReward
    : 2;

  const resolvedTimeframes = ensureValidTimeframes(timeframes);

  const { images, capturedAt, urls } = await captureTradingViewScreenshots(coinPair, resolvedTimeframes);

  const imageParts = resolvedTimeframes.map((tf) => {
    const base64 = images[tf];
    if (!base64) {
      throw new Error(`Missing TradingView screenshot for timeframe ${tf}`);
    }
    return {
      inlineData: {
        data: base64,
        mimeType: 'image/png',
      },
    };
  });

  const prompt = `
      You are an expert trading analyst.
      Analyze the provided trading chart images for the coin pair: ${coinPair}.
      The images are TradingView chart screenshots captured at ${capturedAt}.
      They correspond to the following timeframes in order: ${resolvedTimeframes.join(', ')}.
      The user is interested in trades with a minimum Risk/Reward ratio of 1:${effectiveRiskReward}.
      
      For each timeframe, provide:
      1. Trend
      2. Signal
      3. Entry price
      4. Stop loss price
      5. Take-profit price that satisfies the minimum R:R
      6. Risk/Reward ratio
      7. When to take the trade
      8. RSI reading
      9. RSI direction
      10. Recommended trade action (BUY/SELL/WAIT)

      After all timeframes, provide 2-3 Possible Entries summarising actionable setups and a concise Decision Note.

      Return a JSON object with fields: analyses, possibleEntries, decisionNote.
    `;

  const response = await client.models.generateContent({
    model: 'gemini-2.5-pro',
    contents: { parts: [{ text: prompt }, ...imageParts] },
    config: {
      responseMimeType: 'application/json',
      responseSchema: analysisSchema,
      thinkingConfig: { thinkingBudget: 32768 },
    },
  });

  const payloadText = response.text;
  if (!payloadText) {
    throw new Error('Gemini returned an empty response for trading analysis.');
  }

  let payload;
  try {
    payload = JSON.parse(payloadText);
  } catch (error) {
    throw new Error('Gemini returned invalid JSON for trading analysis.');
  }

  const analyses = (payload.analyses || []).map((analysis, index) => ({
    ...analysis,
    timeframe: resolvedTimeframes[index] || analysis.timeframe,
  }));

  if (!analyses.length) {
    throw new Error('Gemini response did not contain any timeframe analyses.');
  }

  const charts = resolvedTimeframes.reduce((acc, tf) => {
    const base64 = images[tf];
    if (!base64) {
      throw new Error(`Missing TradingView screenshot for timeframe ${tf}`);
    }
    acc[tf] = asDataUrl(base64);
    return acc;
  }, {});

  const sources = resolvedTimeframes.reduce((acc, tf) => {
    const url = urls?.[tf];
    if (url) {
      acc[tf] = url;
    }
    return acc;
  }, {});

  return {
    analyses,
    charts,
    capturedAt,
    sources: Object.keys(sources).length ? sources : undefined,
    possibleEntries: payload.possibleEntries ?? [],
    decisionNote: payload.decisionNote ?? '',
  };
};

const fetchMarketNews = async (coinPair) => {
  const client = ensureGeminiClient();
  if (!coinPair || typeof coinPair !== 'string') {
    throw new Error('coinPair is required.');
  }

  const prompt = `Provide a concise summary of the latest news, market sentiment, and notable recent events for the trading pair ${coinPair}.`;
  const response = await client.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const summary = response.text?.trim();
  if (!summary) {
    throw new Error('Gemini did not return market news content.');
  }

  const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources = groundingChunks
    .filter((chunk) => chunk.web)
    .map((chunk) => ({
      uri: chunk.web.uri,
      title: chunk.web.title || 'Untitled Source',
    }));

  return { summary, sources };
};

const analyzeImage = async (base64Image, mimeType) => {
  const client = ensureGeminiClient();
  if (!base64Image) {
    throw new Error('base64Image is required.');
  }

  const prompt = 'You are a trading chart analysis expert. Analyze the provided chart image and summarise key patterns, support/resistance, indicators, and a potential trading strategy.';

  const response = await client.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: { parts: [{ text: prompt }, { inlineData: { data: base64Image, mimeType } }] },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('Gemini did not return analysis for the provided image.');
  }
  return text;
};

const startServer = async () => {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  app.get('/health', (_, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/analyze', async (req, res) => {
    try {
      const { coinPair, riskReward, timeframes } = req.body || {};
      const normalizedTimeframes = Array.isArray(timeframes)
        ? timeframes.map((tf) => String(tf).trim()).filter(Boolean)
        : typeof timeframes === 'string'
          ? timeframes.split(',').map((tf) => tf.trim()).filter(Boolean)
          : undefined;

      const result = await runTradingAnalysis({
        coinPair,
        riskReward,
        timeframes: normalizedTimeframes,
      });

      res.json(result);
    } catch (error) {
      console.error('[backend] Failed to run Gemini analysis', error);
      const message = resolveErrorMessage(error, 'Failed to run Gemini analysis.');
      const status = /unsupported timeframe/i.test(message) || /coinPair is required/i.test(message)
        ? 400
        : /Gemini client is not configured/i.test(message)
          ? 503
          : 500;
      res.status(status).json({ error: message });
    }
  });

  app.get('/market-news', async (req, res) => {
    try {
      const symbol = typeof req.query.symbol === 'string' ? req.query.symbol : '';
      const result = await fetchMarketNews(symbol);
      res.json(result);
    } catch (error) {
      console.error('[backend] Failed to fetch market news', error);
      const message = resolveErrorMessage(error, 'Failed to fetch market news.');
      const status = /coinPair is required/i.test(message)
        ? 400
        : /Gemini client is not configured/i.test(message)
          ? 503
          : 500;
      res.status(status).json({ error: message });
    }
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
      console.error('[backend] Failed to capture screenshots', error);
      const message = resolveErrorMessage(error, 'Failed to capture TradingView screenshots');
      const status = /unsupported timeframe/i.test(message)
        ? 400
        : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/analyze-image', async (req, res) => {
    try {
      const { base64Image, mimeType = 'image/png' } = req.body || {};
      const text = await analyzeImage(base64Image, mimeType);
      res.json({ summary: text });
    } catch (error) {
      console.error('[backend] Failed to analyze image', error);
      const message = resolveErrorMessage(error, 'Failed to analyze image.');
      const status = /base64Image is required/i.test(message)
        ? 400
        : /Gemini client is not configured/i.test(message)
          ? 503
          : 500;
      res.status(status).json({ error: message });
    }
  });

  const port = await listenWithRetry(app, PORT);
  if (port !== PORT) {
    console.warn(`[backend] Preferred port ${PORT} was busy. Listening on ${port} instead.`);
  } else {
    console.log(`[backend] TradingView server listening on port ${port}`);
  }

  closeBrowserOnExit();
};

startServer().catch((error) => {
  console.error('[backend] Failed to start server', error);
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
          console.warn(`[backend] Port ${port} busy. Trying ${nextPort}`);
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
