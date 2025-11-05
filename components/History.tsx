
import React from 'react';
import { AnalysisResult } from '../types';
import HistoryIcon from './icons/HistoryIcon';

interface HistoryProps {
  history: AnalysisResult[];
  onSelect: (result: AnalysisResult) => void;
}

const History: React.FC<HistoryProps> = ({ history, onSelect }) => {
  if (history.length === 0) {
    return null;
  }

  return (
    <div className="bg-brand-surface p-6 rounded-lg border border-brand-border">
      <h2 className="text-xl font-semibold mb-4 text-brand-text-primary flex items-center">
        <HistoryIcon className="w-6 h-6 mr-3 text-brand-accent" />
        Analysis History
      </h2>
      <ul className="space-y-2">
        {history.map((item) => (
          <li key={item.id}>
            <button
              onClick={() => onSelect(item)}
              className="w-full text-left p-3 bg-brand-bg rounded-md border border-brand-border hover:border-brand-accent transition-colors"
            >
              <span className="font-semibold text-brand-accent">{item.coinPair}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default History;
