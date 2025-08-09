import React, { useState, useEffect, useRef } from 'react';
import { Language } from '../types';
import Icon from './Icon';

interface LanguageSelectorProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: Language[];
  disabled?: boolean;
  overrideName?: string | null;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({ id, value, onChange, options, disabled, overrideName }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(opt => opt.code === value) || options[0];
  const displayName = overrideName || selectedOption.name;


  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);
  
  const filteredOptions = options.filter(option => 
    option.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (code: string) => {
    onChange(code);
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div className="relative w-full" ref={wrapperRef}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between bg-white/50 dark:bg-slate-800/50 border border-slate-300/70 dark:border-slate-700/70 rounded-md py-2 px-3 text-slate-800 dark:text-slate-200 leading-tight focus:outline-none focus:ring-2 focus:ring-primary-500 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span className="truncate pr-1">{displayName}</span>
        <Icon name="chevron-down" className={`w-4 h-4 text-slate-500 dark:text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-20 mt-1 w-full bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border border-slate-300/50 dark:border-slate-700/50 rounded-md shadow-lg max-h-60 flex flex-col">
          <div className="p-2 border-b border-slate-200/80 dark:border-slate-800/80">
            <input
              type="text"
              placeholder="Search language..."
              className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md py-1.5 px-3 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary-500"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              autoFocus
            />
          </div>
          <ul className="overflow-y-auto flex-1 p-1">
            {filteredOptions.map(lang => (
              <li key={lang.code}>
                <button
                  onClick={() => handleSelect(lang.code)}
                  className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${
                    lang.code === value ? 'bg-primary-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-primary-100 dark:hover:bg-primary-900/50'
                  }`}
                >
                  {lang.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;