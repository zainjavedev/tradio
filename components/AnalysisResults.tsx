
import React, { useEffect, useMemo, useState } from 'react';
import { AnalysisResult } from '../types';
import SearchIcon from './icons/SearchIcon';

interface AnalysisResultsProps {
  result: AnalysisResult;
}

const AnalysisResults: React.FC<AnalysisResultsProps> = ({ result }) => {
  const [selectedChart, setSelectedChart] = useState<{ timeframe: string; url: string } | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  const charts = useMemo(() => Object.entries(result.charts), [result.charts]);
  const chartSources = useMemo<Record<string, string>>(
    () => result.chartSources ?? {},
    [result.chartSources],
  );

  const getSentimentClass = (value?: string) => {
    if (!value) {
      return 'text-brand-text-secondary';
    }

    const normalized = value.toLowerCase();
    if (normalized.includes('bull') || normalized.includes('buy') || normalized.includes('rise') || normalized.includes('up')) {
      return 'text-green-400';
    }

    if (normalized.includes('bear') || normalized.includes('sell') || normalized.includes('down') || normalized.includes('fall')) {
      return 'text-red-400';
    }

    if (
      normalized.includes('wait') ||
      normalized.includes('side') ||
      normalized.includes('consolid') ||
      normalized.includes('flat') ||
      normalized.includes('neutral')
    ) {
      return 'text-yellow-200';
    }

    return 'text-brand-text-secondary';
  };

  const getRsiValueClass = (value?: string) => {
    if (!value) {
      return 'text-brand-text-secondary';
    }

    const match = value.match(/(\d+(\.\d+)?)/);
    if (match) {
      const numeric = parseFloat(match[1]);
      if (numeric >= 60) {
        return 'text-green-400';
      }
      if (numeric <= 40) {
        return 'text-red-400';
      }
      return 'text-yellow-200';
    }

    return getSentimentClass(value);
  };

  const renderSentiment = (value?: string) => {
    const sentimentClass = getSentimentClass(value);
    return (
      <span className={`text-sm font-semibold tracking-wide ${sentimentClass}`}>
        {value ?? '—'}
      </span>
    );
  };

  const renderAction = (action?: string) => {
    if (!action) {
      return renderSentiment(undefined);
    }
    return renderSentiment(action.toUpperCase());
  };

  const renderRsiDirectionIcon = (direction?: string) => {
    if (!direction) {
      return null;
    }

    const normalized = direction.toLowerCase();

    if (normalized.includes('rise') || normalized.includes('up')) {
      return (
        <span className="text-green-400" title={direction} aria-label={direction}>
          <svg className="w-3 h-3" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 3l4 4H9v6H7V7H4l4-4z" />
          </svg>
        </span>
      );
    }

    if (normalized.includes('fall') || normalized.includes('down')) {
      return (
        <span className="text-red-400" title={direction} aria-label={direction}>
          <svg className="w-3 h-3" viewBox="0 0 16 16" fill="currentColor">
            <path d="M8 13l-4-4h3V3h2v6h3l-4 4z" />
          </svg>
        </span>
      );
    }

    return (
      <span className="text-yellow-200" title={direction} aria-label={direction}>
        <svg className="w-3 h-3" viewBox="0 0 16 16" fill="currentColor">
          <path d="M3 8h10v2H3z" />
        </svg>
      </span>
    );
  };

  useEffect(() => {
    if (selectedChart) {
      const animationFrame = requestAnimationFrame(() => setIsModalVisible(true));
      return () => cancelAnimationFrame(animationFrame);
    }
    return undefined;
  }, [selectedChart]);

  useEffect(() => {
    if (!isModalVisible && selectedChart) {
      const timeout = setTimeout(() => setSelectedChart(null), 200);
      return () => clearTimeout(timeout);
    }
    return undefined;
  }, [isModalVisible, selectedChart]);

  useEffect(() => {
    if (!selectedChart) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsModalVisible(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedChart]);

  const handleChartClick = (timeframe: string, url: string) => {
    setSelectedChart({ timeframe, url });
  };

  const closeModal = () => {
    setIsModalVisible(false);
  };

  return (
    <div className="space-y-8 mt-8">
      <div className="bg-brand-surface p-6 rounded-lg border border-brand-border">
        <h3 className="text-xl font-semibold mb-4 text-brand-text-primary">
          Timeframe Analysis for <span className="text-brand-accent">{result.coinPair}</span>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-sm text-left text-brand-text-secondary">
            <thead className="text-xs text-brand-text-primary uppercase bg-brand-bg">
              <tr>
                <th scope="col" className="px-4 py-3">Timeframe</th>
                <th scope="col" className="px-4 py-3">Trend</th>
                <th scope="col" className="px-4 py-3">Formation</th>
                <th scope="col" className="px-4 py-3">RSI</th>
              </tr>
            </thead>
            <tbody>
              {result.timeframeAnalyses.map((analysis) => (
                <tr key={analysis.timeframe} className="border-b border-brand-border hover:bg-brand-bg">
                  <th scope="row" className="px-4 py-4 font-medium text-brand-text-primary whitespace-nowrap">{analysis.timeframe}</th>
                  <td className="px-4 py-4 align-top">{renderSentiment(analysis.trend)}</td>
                  <td className="px-4 py-4 align-top">{renderSentiment(analysis.signal)}</td>
                  <td className="px-4 py-4 align-top">
                    {analysis.rsi ? (
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-semibold ${getRsiValueClass(analysis.rsi)}`}>
                          {analysis.rsi}
                        </span>
                        {renderRsiDirectionIcon(analysis.rsiDirection)}
                      </div>
                    ) : (
                      <span className="text-brand-text-secondary">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-brand-surface p-6 rounded-lg border border-brand-border">
        <h3 className="text-xl font-semibold mb-4 text-brand-text-primary">Possible Entries</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-sm text-left text-brand-text-secondary">
            <thead className="text-xs text-brand-text-primary uppercase bg-brand-bg">
              <tr>
                <th scope="col" className="px-4 py-3">Action</th>
                <th scope="col" className="px-4 py-3">Timing</th>
                <th scope="col" className="px-4 py-3">Entry</th>
                <th scope="col" className="px-4 py-3">SL</th>
                <th scope="col" className="px-4 py-3">TP</th>
                <th scope="col" className="px-4 py-3">R:R</th>
                <th scope="col" className="px-4 py-3">Conditions</th>
              </tr>
            </thead>
            <tbody>
              {result.possibleEntries.length > 0 ? (
                result.possibleEntries.map((entry, index) => (
                  <tr key={`possible-entry-${index}`} className="border-b border-brand-border hover:bg-brand-bg">
                    <th scope="row" className="px-4 py-4 font-medium text-brand-text-primary whitespace-nowrap">
                      {renderAction(entry.action)}
                    </th>
                    <td className="px-4 py-4">
                      <span className="text-sm font-semibold text-brand-text-secondary uppercase tracking-wide">
                        {entry.timing}
                      </span>
                    </td>
                    <td className="px-4 py-4">{entry.entry}</td>
                    <td className="px-4 py-4 text-red-400">{entry.sl}</td>
                    <td className="px-4 py-4 text-green-400">{entry.tp}</td>
                    <td className="px-4 py-4">{entry.rr}</td>
                    <td className="px-4 py-4 text-sm text-brand-text-secondary">{entry.conditions}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="px-4 py-4 text-brand-text-secondary" colSpan={7}>
                    No possible entries were generated for the current market context.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {result.decisionNote && (
          <div className="mt-4 bg-brand-bg border border-brand-border rounded-md p-3">
            <h4 className="text-sm font-semibold text-brand-text-primary uppercase tracking-wide">Decision Note</h4>
            <p className="text-sm text-brand-text-secondary leading-snug mt-1">{result.decisionNote}</p>
          </div>
        )}
      </div>

      <div className="bg-brand-surface p-6 rounded-lg border border-brand-border">
        <h3 className="text-xl font-semibold mb-4 text-brand-text-primary">TradingView Charts</h3>
        {result.capturedAt && (
          <p className="text-xs text-brand-text-secondary mb-4">Captured at {new Date(result.capturedAt).toLocaleString()}</p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {charts.map(([timeframe, url]) => {
            const sourceUrl = chartSources[timeframe as keyof typeof chartSources];
            return (
            <button
              type="button"
              key={timeframe}
              onClick={() => handleChartClick(timeframe, url)}
              className="text-left group focus:outline-none focus:ring-2 focus:ring-brand-accent rounded-lg"
            >
              <h4 className="text-md font-semibold text-brand-text-primary mb-2">{timeframe} Chart</h4>
              <div className="relative overflow-hidden rounded-lg border border-brand-border">
                <img
                  src={url}
                  alt={`${result.coinPair} ${timeframe} chart`}
                  className="rounded-lg w-full h-auto object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center text-sm text-white">
                  Click to enlarge
                </span>
              </div>
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 block text-xs text-brand-text-secondary hover:text-brand-accent transition-colors underline-offset-4 hover:underline"
                >
                  Open TradingView source
                </a>
              )}
            </button>
          );
          })}
        </div>
        <p className="text-xs text-brand-text-secondary mt-4 text-center">
          Screenshots gathered automatically from TradingView for the selected symbol.
        </p>
      </div>

      <div className="bg-brand-surface p-6 rounded-lg border border-brand-border">
         <h3 className="text-xl font-semibold mb-4 text-brand-text-primary flex items-center">
            <SearchIcon className="w-5 h-5 mr-3 text-brand-accent"/>
            Market News & Sentiment
        </h3>
        <p className="text-brand-text-secondary mb-4 whitespace-pre-wrap">{result.marketNews.summary}</p>
        {result.marketNews.sources.length > 0 && (
            <div>
                <h4 className="font-semibold text-brand-text-primary mb-2">Sources:</h4>
                <ul className="list-disc list-inside space-y-1">
                    {result.marketNews.sources.map((source, index) => (
                        <li key={index}>
                            <a href={source.uri} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline text-sm">
                                {source.title}
                            </a>
                        </li>
                    ))}
                </ul>
            </div>
        )}
      </div>

      {selectedChart && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center bg-black/70 transition-opacity duration-300 ${
            isModalVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          onClick={closeModal}
          aria-modal="true"
          role="dialog"
        >
          <div
            className={`bg-brand-surface border border-brand-border rounded-xl shadow-2xl max-w-5xl w-full mx-4 overflow-hidden transform transition-all duration-300 ${
              isModalVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-brand-border">
              <div>
                <h4 className="text-lg font-semibold text-brand-text-primary">
                  {result.coinPair} — {selectedChart.timeframe} Chart
                </h4>
                {result.capturedAt && (
                  <p className="text-xs text-brand-text-secondary">
                    Captured at {new Date(result.capturedAt).toLocaleString()}
                  </p>
                )}
                {chartSources?.[selectedChart.timeframe as keyof typeof chartSources] && (
                  <a
                    href={chartSources[selectedChart.timeframe as keyof typeof chartSources]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-brand-accent hover:text-brand-text-primary underline underline-offset-2 mt-1 inline-block"
                  >
                    View on TradingView
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-brand-text-secondary hover:text-brand-text-primary transition-colors"
                aria-label="Close chart preview"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className="bg-black">
              <img
                src={selectedChart.url}
                alt={`${result.coinPair} ${selectedChart.timeframe} chart enlarged`}
                className="w-full h-auto object-contain max-h-[80vh]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalysisResults;
