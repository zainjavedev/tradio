const DEFAULT_TIMEFRAMES = ['1m', '15m', '1h', '4h', '1d'] as const;

type SupportedTimeframe = (typeof DEFAULT_TIMEFRAMES)[number];

export interface TradingViewScreenshotResponse {
  images: Record<SupportedTimeframe | string, string>;
  capturedAt: string;
  urls?: Record<SupportedTimeframe | string, string>;
}

const ensureApiUrl = () => {
  const url = import.meta.env.VITE_AUTOMATION_API_URL;
  if (!url) {
    throw new Error('Automation API URL is not configured. Set VITE_AUTOMATION_API_URL in your .env file.');
  }
  return url.replace(/\/$/, '');
};

export const fetchTradingViewScreenshots = async (
  coinPair: string,
  timeframes: SupportedTimeframe[] = [...DEFAULT_TIMEFRAMES],
): Promise<TradingViewScreenshotResponse> => {
  const baseUrl = ensureApiUrl();
  const query = new URLSearchParams({
    symbol: coinPair,
    timeframes: timeframes.join(','),
  });

  const response = await fetch(`${baseUrl}/screenshots?${query.toString()}`);

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Failed to fetch TradingView screenshots: ${errorText}`);
  }

  return response.json() as Promise<TradingViewScreenshotResponse>;
};

export const asDataUrl = (base64: string, mimeType: string = 'image/png') =>
  `data:${mimeType};base64,${base64}`;
