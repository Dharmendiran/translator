
import React, { useState } from 'react';
import { HistoryItem } from '../types';
import Icon from './Icon';

interface HistoryPanelProps {
  history: HistoryItem[];
  languageNameMap: { [code: string]: string };
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onReuse: (item: HistoryItem) => void;
  onExport: () => void;
}

const HistoryPanel: React.FC<HistoryPanelProps> = ({ history, languageNameMap, onDelete, onClearAll, onReuse, onExport }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copiedInfo, setCopiedInfo] = useState<{ id: string; type: 'translation' | 'latin' } | null>(null);

  const handleCopy = (text: string, id: string, type: 'translation' | 'latin') => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedInfo({ id, type });
    setTimeout(() => {
        setCopiedInfo(null);
    }, 2000);
  };


  if (history.length === 0) {
    return null;
  }

  return (
    <div className="w-full max-w-3xl mx-auto mt-6">
      <div className="bg-white/50 dark:bg-slate-850/50 rounded-xl shadow-lg backdrop-blur-lg border border-white/30 dark:border-slate-800/50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex justify-between items-center p-4 text-left focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 dark:focus:ring-offset-slate-950 rounded-lg"
          aria-expanded={isOpen}
          aria-controls="history-content"
        >
          <div className="flex items-center gap-3">
            <Icon name="history" className="w-6 h-6 text-primary-500" />
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
              Translation History
            </h2>
            <span className="text-sm bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full">
              {history.length}
            </span>
          </div>
          <Icon name="chevron-down" className={`w-5 h-5 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {isOpen && (
          <div id="history-content" className="border-t border-slate-200/80 dark:border-slate-800/80">
            <div className="p-4 flex justify-end gap-4 border-b border-slate-200/80 dark:border-slate-800/80">
              <button
                onClick={onExport}
                className="flex items-center gap-2 text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-500 font-medium transition-colors"
              >
                <Icon name="download" className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
              <button
                onClick={onClearAll}
                className="flex items-center gap-2 text-sm text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-500 font-medium transition-colors"
              >
                <Icon name="trash" className="w-4 h-4" />
                <span>Clear All History</span>
              </button>
            </div>
            <ul className="max-h-96 overflow-y-auto divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {history.map(item => (
                <li key={item.id} className="p-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/50 group">
                  <div className="flex justify-between items-start">
                    <div className='flex-1 overflow-hidden pr-2'>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                        <span>{languageNameMap[item.sourceLang] || 'Unknown'}</span>
                        <span className="mx-1.5">&rarr;</span>
                        <span>{languageNameMap[item.targetLang] || 'Unknown'}</span>
                      </div>
                      {item.inputText && (
                         <p className="text-slate-600 dark:text-slate-300 mb-2 text-sm truncate">
                            <strong className="font-medium text-slate-700 dark:text-slate-200">Original:</strong> {item.inputText}
                         </p>
                      )}
                      
                      <div className="flex justify-between items-center">
                        <p className="text-slate-800 dark:text-slate-100 font-semibold mb-1 pr-2 flex-1 break-words">
                            {item.result.translation}
                        </p>
                        <button
                            onClick={() => handleCopy(item.result.translation, item.id, 'translation')}
                            className="relative p-1 rounded-full text-slate-500 dark:text-slate-400 opacity-100 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-slate-200 dark:hover:bg-slate-700"
                            aria-label="Copy translation"
                            title="Copy translation"
                        >
                            <Icon name="copy" className="w-4 h-4" />
                            {copiedInfo?.id === item.id && copiedInfo.type === 'translation' && (
                            <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-xs bg-slate-800 text-white px-2 py-1 rounded z-20 whitespace-nowrap">Copied!</div>
                            )}
                        </button>
                      </div>

                      {item.result.latinScript && (
                          <div className="flex justify-between items-center mt-1">
                            <p className="text-slate-500 dark:text-slate-400 font-mono text-sm pr-2 flex-1 break-words">
                                {item.result.latinScript}
                            </p>
                            <button
                                onClick={() => handleCopy(item.result.latinScript, item.id, 'latin')}
                                className="relative p-1 rounded-full text-slate-500 dark:text-slate-400 opacity-100 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-slate-200 dark:hover:bg-slate-700"
                                aria-label="Copy latin script"
                                title="Copy latin script"
                              >
                                <Icon name="copy" className="w-4 h-4" />
                                {copiedInfo?.id === item.id && copiedInfo.type === 'latin' && (
                                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-xs bg-slate-800 text-white px-2 py-1 rounded z-20 whitespace-nowrap">Copied!</div>
                                )}
                              </button>
                          </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-2 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity focus-within:opacity-100">
                       <button 
                        onClick={() => onReuse(item)}
                        className="p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                        aria-label="Reuse this translation"
                        title="Reuse this translation"
                        >
                        <Icon name="swap" className="w-4 h-4"/>
                      </button>
                      <button
                        onClick={() => onDelete(item.id)}
                        className="p-1.5 rounded-full text-red-500 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50"
                        aria-label="Delete history item"
                        title="Delete"
                      >
                        <Icon name="trash" className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default HistoryPanel;