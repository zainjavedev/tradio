
import React from 'react';
import ChartIcon from './icons/ChartIcon';

interface TradingAnalysisFormProps {
  coinPair: string;
  setCoinPair: (value: string) => void;
  onAnalyze: () => void;
  isLoading: boolean;
}

const TradingAnalysisForm: React.FC<TradingAnalysisFormProps> = ({
  coinPair,
  setCoinPair,
  onAnalyze,
  isLoading,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAnalyze();
  };

  const coinOptions = [
    "BTC/USDT", "ETH/USDT", "SOL/USDT", "XRP/USDT",
    "DOGE/USDT", "ADA/USDT", "AVAX/USDT", "LINK/USDT",
    "XAU/USD", "GLD/USDT"
  ];

  return (
    <div className="bg-brand-surface p-6 rounded-lg border border-brand-border">
      <h2 className="text-xl font-semibold mb-4 text-brand-text-primary flex items-center">
        <ChartIcon className="w-6 h-6 mr-3 text-brand-accent" />
        Coin Pair Analysis
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="coinPair" className="block text-sm font-medium text-brand-text-secondary mb-1">
            Coin Pair
          </label>
          <div className="relative">
            <select
              id="coinPair"
              value={coinPair}
              onChange={(e) => setCoinPair(e.target.value)}
              className="w-full bg-brand-bg border border-brand-border rounded-md px-3 py-2 text-brand-text-primary focus:ring-2 focus:ring-brand-accent focus:border-brand-accent outline-none transition appearance-none"
              required
              disabled={isLoading}
            >
              {coinOptions.map(option => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-brand-text-secondary">
              <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
            </div>
          </div>
          <p className="text-xs text-brand-text-secondary mt-2">
            Risk/Reward is auto-selected per symbol with a minimum of 1:2.
          </p>
        </div>
        <button
          type="submit"
          disabled={isLoading || !coinPair}
          className="w-full bg-brand-accent text-brand-bg font-bold py-2 px-4 rounded-md hover:bg-opacity-80 transition-all duration-300 disabled:bg-gray-500 disabled:cursor-not-allowed flex items-center justify-center"
        >
          {isLoading ? 'Thinking...' : 'Analyze'}
        </button>
      </form>
    </div>
  );
};

export default TradingAnalysisForm;
