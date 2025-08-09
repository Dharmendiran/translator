
import React, { useState, useEffect, useRef } from 'react';
import { THEMES } from '../constants';
import type { ThemeOption } from '../types';
import Icon from './Icon';

interface ThemeSelectorProps {
  currentTheme: string;
  onChangeTheme: (themeClassName: string) => void;
  currentMode: 'light' | 'dark';
}

const ThemeSelector: React.FC<ThemeSelectorProps> = ({ currentTheme, onChangeTheme, currentMode }) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [wrapperRef]);

  const handleSelect = (theme: ThemeOption) => {
    onChangeTheme(theme.className);
    setIsOpen(false);
  };

  const getThemeColor = (themeClassName: string) => {
    const theme = THEMES.find(t => t.className === themeClassName);
    if (!theme) return '#d946ef'; // Default fuchsia
    const colorInt = currentMode === 'light' 
      ? theme.vanta.light.color1 
      : theme.vanta.dark.color1;
    return `#${colorInt.toString(16).padStart(6, '0')}`;
  };

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-950 focus:ring-primary-500"
        aria-label="Change theme color"
      >
        <Icon name="palette" className="w-6 h-6" />
      </button>

      {isOpen && (
        <div className="absolute z-20 top-full right-0 mt-2 w-44 sm:w-48 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border border-slate-300/50 dark:border-slate-700/50 rounded-md shadow-lg">
          <ul className="p-2">
            {THEMES.map(theme => (
              <li key={theme.className}>
                <button
                  onClick={() => handleSelect(theme)}
                  className={`w-full text-left px-3 py-2 text-sm rounded-md flex items-center gap-3 transition-colors ${
                    theme.className === currentTheme ? 'bg-primary-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-primary-100 dark:hover:bg-primary-900/50'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-slate-400/50"
                    style={{ backgroundColor: getThemeColor(theme.className) }}
                  ></span>
                  <span>{theme.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default ThemeSelector;