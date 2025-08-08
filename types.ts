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