import React, { useState, useEffect, useRef } from 'react';
import { ANIMATION_OPTIONS } from '../constants';
import type { AnimationOption } from '../types';
import Icon from './Icon';

interface AnimationSelectorProps {
  currentAnimation: string;
  onChangeAnimation: (constructorName: AnimationOption['constructorName']) => void;
  isAnimated: boolean;
}

const AnimationSelector: React.FC<AnimationSelectorProps> = ({ currentAnimation, onChangeAnimation, isAnimated }) => {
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

  const handleSelect = (animation: AnimationOption) => {
    onChangeAnimation(animation.constructorName);
    setIsOpen(false);
  };
  
  const currentOption = ANIMATION_OPTIONS.find(opt => opt.constructorName === currentAnimation) || ANIMATION_OPTIONS[0];

  return (
    <div className="relative" ref={wrapperRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-950 focus:ring-primary-500"
        aria-label={`Change background animation. Current: ${currentOption.name}`}
        title={`Current animation: ${currentOption.name}`}
      >
        <Icon name="sparkles" className={`w-6 h-6 transition-colors ${isAnimated ? 'text-primary-500 dark:text-primary-400' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-20 top-full right-0 mt-2 w-44 sm:w-48 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border border-slate-300/50 dark:border-slate-700/50 rounded-md shadow-lg">
          <ul className="p-2">
            {ANIMATION_OPTIONS.map(option => (
              <li key={option.constructorName}>
                <button
                  onClick={() => handleSelect(option)}
                  className={`w-full text-left px-3 py-2 text-sm rounded-md flex items-center gap-3 transition-colors ${
                    option.constructorName === currentAnimation ? 'bg-primary-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-primary-100 dark:hover:bg-primary-900/50'
                  }`}
                >
                  <span>{option.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default AnimationSelector;
