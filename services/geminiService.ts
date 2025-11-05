import { TimeframeAnalysis, AnalysisResult } from '../types';

interface BackendAnalysisResponse {
  analyses: TimeframeAnalysis[];
  charts: AnalysisResult['charts'];
  capturedAt: string;
  sources?: AnalysisResult['chartSources'];
  possibleEntries?: AnalysisResult['possibleEntries'];
  decisionNote?: string;
}

interface BackendNewsResponse {
  summary: string;
  sources: { uri: string; title: string }[];
}

const ensureBackendUrl = () => {
  const url = import.meta.env.VITE_BACKEND_API_URL ?? import.meta.env.VITE_AUTOMATION_API_URL;
  if (!url) {
    throw new Error('Backend API URL is not configured. Set VITE_BACKEND_API_URL in your .env file.');
  }
  return url.replace(/\/$/, '');
};

const parseJsonResponse = async <T>(response: Response, fallback: string): Promise<T> => {
  if (response.ok) {
    return response.json() as Promise<T>;
  }

  let errorDetails = '';

  try {
    const json = await response.clone().json();
    if (json && typeof json.error === 'string' && json.error.trim()) {
      errorDetails = json.error.trim();
    }
  } catch {
    // ignore parsing errors
  }

  if (!errorDetails) {
    try {
      const text = await response.text();
      if (text.trim()) {
        errorDetails = text.trim();
      }
    } catch {
      // ignore read errors
    }
  }

  const message = errorDetails
    ? `${fallback}: ${errorDetails}`
    : `${fallback} (status ${response.status})`;

  throw new Error(message);
};

export const analyzeTradingChart = async (
  coinPair: string,
  riskReward: number,
): Promise<{
  analyses: TimeframeAnalysis[];
  charts: AnalysisResult['charts'];
  capturedAt: string;
  sources?: AnalysisResult['chartSources'];
  possibleEntries: AnalysisResult['possibleEntries'];
  decisionNote: string;
}> => {
  const baseUrl = ensureBackendUrl();
  const payload = {
    coinPair,
    riskReward,
  };

  const response = await fetch(`${baseUrl}/analyze`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await parseJsonResponse<BackendAnalysisResponse>(
    response,
    'Failed to get trading analysis from backend',
  );

  if (!data.analyses || !data.charts || !data.capturedAt) {
    throw new Error('Backend response was missing required analysis fields.');
  }

  return {
    analyses: data.analyses,
    charts: data.charts,
    capturedAt: data.capturedAt,
    sources: data.sources,
    possibleEntries: data.possibleEntries ?? [],
    decisionNote: data.decisionNote ?? '',
  };
};

export const getMarketNews = async (coinPair: string): Promise<BackendNewsResponse> => {
  const baseUrl = ensureBackendUrl();
  const params = new URLSearchParams({ symbol: coinPair });
  const response = await fetch(`${baseUrl}/market-news?${params.toString()}`);

  const data = await parseJsonResponse<BackendNewsResponse>(
    response,
    'Failed to get market news from backend',
  );

  return {
    summary: data.summary,
    sources: Array.isArray(data.sources) ? data.sources : [],
  };
};

export const analyzeImage = async (base64Image: string, mimeType: string): Promise<string> => {
  const baseUrl = ensureBackendUrl();
  const response = await fetch(`${baseUrl}/analyze-image`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ base64Image, mimeType }),
  });

  const data = await parseJsonResponse<{ summary: string }>(
    response,
    'Failed to analyze image via backend',
  );

  if (!data.summary) {
    throw new Error('Backend did not return an image analysis summary.');
  }

  return data.summary;
};
