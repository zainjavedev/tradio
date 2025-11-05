
import { GoogleGenAI, Type } from "@google/genai";
import { TimeframeAnalysis, AnalysisResult } from '../types';
import { asDataUrl, fetchTradingViewScreenshots } from './tradingViewAutomation';

const resolveApiKey = () => {
  const key = import.meta.env.VITE_GEMINI_API_KEY ?? import.meta.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error('Gemini API key is not configured. Set VITE_GEMINI_API_KEY in your .env file.');
  }
  return key;
};

const apiKey = resolveApiKey();
const ai = new GoogleGenAI({ apiKey });

const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    analyses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          timeframe: { type: Type.STRING, description: 'The timeframe (e.g., 15m, 1h, 4h, 1d).' },
          trend: { type: Type.STRING, description: 'The current market trend (e.g., Bullish, Bearish, Sideways).' },
          signal: { type: Type.STRING, description: 'The trading signal identified (e.g., Bullish Engulfing, Head and Shoulders, None).' },
          entry: { type: Type.STRING, description: 'Suggested entry price.' },
          sl: { type: Type.STRING, description: 'Suggested stop-loss price.' },
          tp: { type: Type.STRING, description: 'Suggested take-profit price.' },
          rr: { type: Type.STRING, description: 'The calculated Risk:Reward ratio.' },
          whenToTrade: { type: Type.STRING, description: 'Conditions or timing for when to take the trade (e.g., "On retest of support", "Immediately").' },
          rsi: { type: Type.STRING, description: 'Relative Strength Index reading (e.g., "RSI 58").' },
          rsiDirection: { type: Type.STRING, description: 'Direction of the RSI trend (e.g., Rising, Falling, Flat).' },
          tradeAction: { type: Type.STRING, description: 'One of BUY, SELL, or WAIT describing the preferred action.' },
        },
        required: ['timeframe', 'trend', 'signal', 'entry', 'sl', 'tp', 'rr', 'whenToTrade', 'rsi', 'rsiDirection', 'tradeAction'],
      },
    },
    possibleEntries: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING, description: 'Primary stance for this entry (e.g., BUY, SELL, SCALP, HEDGE).' },
          timing: { type: Type.STRING, description: 'When to execute the entry (e.g., NOW, On pullback, Wait for breakout).' },
          entry: { type: Type.STRING, description: 'Suggested entry price or zone.' },
          sl: { type: Type.STRING, description: 'Suggested stop-loss placement.' },
          tp: { type: Type.STRING, description: 'Suggested take-profit target.' },
          rr: { type: Type.STRING, description: 'Expected risk-to-reward for this setup.' },
          conditions: { type: Type.STRING, description: 'Key conditions or trigger for this entry, referencing price structure, trends, or indicators.' },
        },
        required: ['action', 'timing', 'entry', 'sl', 'tp', 'rr', 'conditions'],
      },
    },
    decisionNote: {
      type: Type.STRING,
      description: 'Concise summary of the optimal overall action based on all timeframes.',
    },
  },
  required: ['analyses', 'possibleEntries', 'decisionNote'],
};

export const analyzeTradingChart = async (coinPair: string, riskReward: number): Promise<{
  analyses: TimeframeAnalysis[];
  charts: AnalysisResult['charts'];
  capturedAt: string;
  sources?: AnalysisResult['chartSources'];
  possibleEntries: AnalysisResult['possibleEntries'];
  decisionNote: string;
}> => {
  try {
    const timeframes: (keyof AnalysisResult['charts'])[] = ['1m', '15m', '1h', '4h', '1d'];
    const { images, capturedAt, urls } = await fetchTradingViewScreenshots(coinPair, timeframes);

    const chartMap = timeframes.reduce((acc, tf) => {
        const base64 = images[tf];
        if (!base64) {
          throw new Error(`Missing TradingView screenshot for timeframe ${tf}`);
        }
        acc[tf] = asDataUrl(base64);
        return acc;
    }, {} as AnalysisResult['charts']);

    const imageParts = timeframes.map(tf => ({
      inlineData: {
        data: images[tf],
        mimeType: 'image/png',
      },
    }));

    const prompt = `
      You are an expert trading analyst.
      Analyze the five provided trading chart images for the coin pair: ${coinPair}.
      The images are direct TradingView chart screenshots with real market data sourced in ${capturedAt}.
      They correspond to the following timeframes in order: 1m, 15m, 1h, 4h, and 1d.
      The user is interested in trades with a minimum Risk/Reward ratio of 1:${riskReward}.
      
      For each timeframe, provide the following based on its corresponding chart image:
      1.  **Trend**: Identify the current market trend (e.g., Bullish, Bearish, Sideways).
      2.  **Signal**: Name a specific trading signal or pattern you see (e.g., Bullish Engulfing, Head and Shoulders, RSI Divergence). If none, state "None".
      3.  **Entry**: Suggest a specific entry price based on the chart's y-axis values.
      4.  **SL**: Suggest a specific Stop-Loss price.
      5.  **TP**: Suggest a specific Take-Profit price that meets the minimum R:R of 1:${riskReward}.
      6.  **R:R**: Calculate the final Risk:Reward ratio.
      7.  **When to Trade**: Briefly describe the ideal conditions for entering this trade (e.g., "On break of resistance", "Wait for confirmation candle").
      8.  **RSI**: Provide the current RSI reading visible or implied from the chart, or estimate it.
      9.  **RSI Direction**: Indicate whether the RSI is rising, falling, or flat and briefly summarize the momentum.
      10. **Trade Action**: State a single word action of BUY, SELL, or WAIT based on the overall reading.
      After analyzing all timeframes, provide:
      - A list of 2 to 3 "Possible Entries" that do NOT depend on the named timeframes, but instead describe actionable setups based on current price structure, trend alignment, and RSI context. Each entry should include the action (e.g., BUY, SELL, WAIT TO BUY), a timing cue (e.g., NOW, On pullback, On breakout confirmation), a price or zone, stop-loss, take-profit, expected R:R, and a brief condition describing what should happen before taking the trade (e.g., "Buy the pullback into 64.2k support if RSI stays above 50").
      - A single overall Decision Note (1-2 sentences) summarizing the optimal trade plan or caution considering the combined signals.

      Return a JSON object with:
      - "analyses": array of the five timeframe analyses in order (1m, 15m, 1h, 4h, 1d) using the specified fields.
      - "possibleEntries": array of objects representing the trade setups described above.
      - "decisionNote": string containing the overall Decision Note.
    `;
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-pro',
      contents: { parts: [{ text: prompt }, ...imageParts] },
      config: {
        responseMimeType: "application/json",
        responseSchema: analysisSchema,
        thinkingConfig: { thinkingBudget: 32768 }
      },
    });

    const payload = JSON.parse(response.text) as {
      analyses: TimeframeAnalysis[];
      possibleEntries: AnalysisResult['possibleEntries'];
      decisionNote: string;
    };
    const analysesWithTimeframes = payload.analyses.map((analysis, index) => ({
        ...analysis,
        timeframe: timeframes[index]
    }));

    const sourceMap: AnalysisResult['chartSources'] | undefined = urls
      ? timeframes.reduce((acc, tf) => {
          const url = urls[tf];
          if (url) {
            acc[tf] = url;
          }
          return acc;
        }, {} as NonNullable<AnalysisResult['chartSources']>)
      : undefined;

    return {
      analyses: analysesWithTimeframes,
      charts: chartMap,
      capturedAt,
      sources: sourceMap,
      possibleEntries: payload.possibleEntries ?? [],
      decisionNote: payload.decisionNote,
    };

  } catch (error) {
    console.error("Error in analyzeTradingChart:", error);
    if (error instanceof Error) {
      throw new Error(`Failed to get trading analysis from Gemini: ${error.message}`);
    }
    throw new Error("Failed to get trading analysis from Gemini due to an unknown error.");
  }
};


export const getMarketNews = async (coinPair: string): Promise<{ summary: string, sources: { uri: string; title: string; }[] }> => {
  try {
    const prompt = `Provide a brief summary of the latest news, market sentiment, and any significant recent events for the trading pair ${coinPair}.`;
    const response = await ai.models.generateContent({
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
        .filter(chunk => chunk.web)
        .map(chunk => ({
            uri: chunk.web.uri,
            title: chunk.web.title || 'Untitled Source'
        }));

    return { summary, sources };
  } catch (error) {
    console.error("Error in getMarketNews:", error);
    if (error instanceof Error) {
      const sanitizedMessage = error.message || 'Unknown Gemini error.';
      throw new Error(`Failed to get market news from Gemini: ${sanitizedMessage}`);
    }
    throw new Error("Failed to get market news from Gemini due to an unknown error.");
  }
};

export const analyzeImage = async (base64Image: string, mimeType: string): Promise<string> => {
    try {
        const prompt = "You are a trading chart analysis expert. Analyze the provided chart image. Identify the asset, key patterns, support and resistance levels, potential indicators (like RSI, MACD if visible), and suggest a potential trading strategy based on what you see. Be concise and clear.";

        const imagePart = {
            inlineData: {
                data: base64Image,
                mimeType,
            },
        };

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [{ text: prompt }, imagePart] },
        });

        return response.text;
    } catch (error) {
        console.error("Error in analyzeImage:", error);
        throw new Error("Failed to analyze image with Gemini.");
    }
};
