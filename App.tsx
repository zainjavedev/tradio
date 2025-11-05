
import React, { useState, useCallback } from 'react';
import Header from './components/Header';
import TradingAnalysisForm from './components/TradingAnalysisForm';
import AnalysisResults from './components/AnalysisResults';
import History from './components/History';
import Loader from './components/Loader';
import { analyzeTradingChart, getMarketNews } from './services/geminiService';
import { AnalysisResult } from './types';

const App: React.FC = () => {
  const [coinPair, setCoinPair] = useState('BTC/USDT');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [flowLogs, setFlowLogs] = useState<string[]>([]);

  const deriveRiskReward = useCallback((pair: string): number => {
    const upper = pair.toUpperCase();
    if (upper.includes('BTC') || upper.includes('ETH')) {
      return 3;
    }
    if (upper.includes('XAU') || upper.includes('GLD')) {
      return 2;
    }
    return 2.5;
  }, []);

  const timestampMessage = useCallback((message: string) => {
    const now = new Date().toLocaleTimeString();
    return `${now} ${message}`;
  }, []);

  const logStep = useCallback((message: string) => {
    setFlowLogs(prev => [...prev, timestampMessage(message)]);
  }, [timestampMessage]);

  const handleAnalyze = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setCurrentAnalysis(null);
    const riskReward = deriveRiskReward(coinPair);
    setFlowLogs([timestampMessage(`Starting analysis for ${coinPair} with auto-selected R:R 1:${riskReward}`)]);

    try {
      logStep('Requesting trading chart analysis from backend...');
      const chartAnalysisPromise = analyzeTradingChart(coinPair, riskReward).then(result => {
        logStep('Trading chart analysis received.');
        return result;
      });

      logStep('Requesting market news from backend...');
      const marketNewsPromise = getMarketNews(coinPair).then(result => {
        logStep('Market news received.');
        return result;
      });

      const [chartAnalysisData, marketNewsData] = await Promise.all([
        chartAnalysisPromise,
        marketNewsPromise,
      ]);

      const newAnalysis: AnalysisResult = {
        id: new Date().toISOString(),
        coinPair,
        riskReward,
        timeframeAnalyses: chartAnalysisData.analyses,
        charts: chartAnalysisData.charts,
        capturedAt: chartAnalysisData.capturedAt,
        marketNews: marketNewsData,
        chartSources: chartAnalysisData.sources,
        possibleEntries: chartAnalysisData.possibleEntries,
        decisionNote: chartAnalysisData.decisionNote,
      };
      
      setCurrentAnalysis(newAnalysis);
      setHistory(prev => [newAnalysis, ...prev]);
      logStep('Analysis successfully completed.');

    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
      logStep('Analysis failed.');
    } finally {
      setIsLoading(false);
      logStep('Analysis flow finished.');
    }
  }, [coinPair, deriveRiskReward, logStep, timestampMessage]);

  const handleSelectHistory = (result: AnalysisResult) => {
    setCurrentAnalysis(result);
    setCoinPair(result.coinPair);
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen bg-brand-bg font-sans">
      <Header />
      <main className="max-w-7xl mx-auto p-4 md:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <aside className="lg:col-span-1 space-y-8">
            <TradingAnalysisForm
              coinPair={coinPair}
              setCoinPair={setCoinPair}
              onAnalyze={handleAnalyze}
              isLoading={isLoading}
            />
            <History history={history} onSelect={handleSelectHistory} />
          </aside>
          <div className="lg:col-span-2">
            {isLoading && (
              <div className="bg-brand-surface p-6 rounded-lg border border-brand-border">
                <Loader text={`Thinking with gemini-2.5-pro for ${coinPair}...`} />
              </div>
            )}
            {flowLogs.length > 0 && (
              <div className="bg-brand-surface p-4 rounded-lg border border-brand-border mt-4">
                <h3 className="text-sm font-semibold text-brand-text-primary uppercase tracking-wide">Flow Status</h3>
                <ul className="mt-2 space-y-1 text-sm text-brand-text-secondary">
                  {flowLogs.map((log, index) => (
                    <li key={`${log}-${index}`} className="break-words">{log}</li>
                  ))}
                </ul>
              </div>
            )}
            {error && <div className="bg-red-900/50 text-red-300 p-3 rounded-md border border-red-700">{error}</div>}
            
            {currentAnalysis && !isLoading && <AnalysisResults result={currentAnalysis} />}
            
            {!currentAnalysis && !isLoading && !error && (
              <div className="bg-brand-surface flex flex-col items-center justify-center p-10 rounded-lg border-2 border-dashed border-brand-border h-full">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-16 h-16 text-brand-border mb-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
                  <h2 className="text-xl font-semibold text-brand-text-primary">Ready for Analysis</h2>
                  <p className="text-brand-text-secondary mt-2">Enter a coin pair to begin.</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
