export interface Language {
  code: string;
  name: string;
}

export interface TranslationResult {
  translation: string;
  latinScript: string;
}

export interface HistoryItem {
  id: string;
  sourceLang: string;
  targetLang: string;
  inputText: string;
  result: TranslationResult;
  timestamp: number;
}

export interface LanguageDetectionResult {
  languageCode: string;
  languageName: string;
  isTransliterated: boolean;
  colloquialName: string | null;
}

export interface ThemeOption {
  name: string;
  className: string;
  vanta: {
    light: { color1: number; color2: number };
    dark: { color1: number; color2: number };
  };
}