
export interface TimeframeAnalysis {
  timeframe: string;
  trend: string;
  signal: string;
  entry: string;
  sl: string;
  tp: string;
  rr: string;
  whenToTrade: string;
  rsi?: string;
  rsiDirection?: string;
  tradeAction?: 'BUY' | 'SELL' | 'WAIT' | string;
}

export interface PossibleEntry {
  action: string;
  timing: string;
  entry: string;
  sl: string;
  tp: string;
  rr: string;
  conditions: string;
}

export interface AnalysisResult {
  id: string;
  coinPair: string;
  riskReward: number;
  timeframeAnalyses: TimeframeAnalysis[];
  charts: {
    '1m': string;
    '15m': string;
    '1h': string;
    '4h': string;
    '1d': string;
  };
  chartUrls?: {
    '1m'?: string;
    '15m'?: string;
    '1h'?: string;
    '4h'?: string;
    '1d'?: string;
  };
  chartSources?: {
    '1m'?: string;
    '15m'?: string;
    '1h'?: string;
    '4h'?: string;
    '1d'?: string;
  };
  possibleEntries: PossibleEntry[];
  decisionNote: string;
  capturedAt?: string;
  marketNews: {
    summary: string;
    sources: { uri: string; title: string; }[];
  };
}
