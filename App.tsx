import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { Language, TranslationResult, HistoryItem, ThemeOption, AnimationOption } from './types';
import { AUTO_LANGUAGE, SUPPORTED_LANGUAGES, INPUT_CHAR_LIMIT, THEMES } from './constants';
import { 
    getTranslation, 
    detectLanguage, 
    extractTextFromImage, 
    transcribeAudio, 
    transcribeAudioBlob,
    isAudioSupportedForLang,
    generateAudioFromText,
    languageToVoiceMap
} from './services/geminiService';
import LanguageSelector from './components/LanguageSelector';
import Icon from './components/Icon';
import HistoryPanel from './components/HistoryPanel';
import { useSpeechToText } from './hooks/useSpeechToText';
import OutputSkeleton from './components/OutputSkeleton';
import ToggleSwitch from './components/ToggleSwitch';
import ThemeSelector from './components/ThemeSelector';
import AnimationSelector from './components/AnimationSelector';

declare global {
    interface Window {
        VANTA: any;
        THREE: any;
    }
}

type Tab = 'text' | 'audio' | 'camera';
type Theme = 'light' | 'dark';
type MicPermission = 'prompt' | 'granted' | 'denied';

const HISTORY_STORAGE_KEY = 'translationHistory';
const THEME_STORAGE_KEY = 'translatorTheme';
const ANIMATION_STORAGE_KEY = 'translatorAnimation';
const HISTORY_LIMIT = 50;


interface OutputAreaProps {
    result: TranslationResult | null;
    isLoading: boolean;
    targetLang: string;
    onClear: () => void;
    onGenerateAudio: () => void;
    isGeneratingAudio: boolean;
    audioUrl: string | null;
    isAudioSupported: boolean;
    audioError: string | null;
}


const OutputArea: React.FC<OutputAreaProps> = ({ result, isLoading, onClear, onGenerateAudio, isGeneratingAudio, audioUrl, isAudioSupported, audioError }) => {
    const [showCopied, setShowCopied] = useState(false);
    const [copiedTarget, setCopiedTarget] = useState<'translation' | 'latin' | null>(null);

    const handleCopy = (text: string, type: 'translation' | 'latin') => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setCopiedTarget(type);
        setShowCopied(true);
        setTimeout(() => {
            setShowCopied(false);
            setCopiedTarget(null);
        }, 2000);
    };
    
    const hasError = result?.translation.startsWith('Error:');

    if (isLoading) {
        return <OutputSkeleton />;
    }

    if (!result || (!result.translation && !result.latinScript)) {
        return (
            <div className="flex items-center justify-center h-48 bg-slate-200/50 dark:bg-slate-800/30 rounded-lg p-4 border-2 border-dashed border-slate-300 dark:border-slate-700/50">
                <p className="text-slate-500 dark:text-slate-400">Translation will appear here</p>
            </div>
        );
    }

    return (
        <div className={`relative bg-white/20 dark:bg-slate-800/30 rounded-lg p-4 border ${hasError ? 'border-red-500/50' : 'border-slate-300/20 dark:border-slate-700/50'}`}>
            {hasError ? (
                <>
                    <div className="pr-10">
                        <p className="text-red-500 dark:text-red-400">{result.translation}</p>
                    </div>
                    <button onClick={onClear} className="absolute top-2 right-2 p-1.5 rounded-full text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors" aria-label="Clear output">
                         <Icon name="clear" className="w-5 h-5" />
                    </button>
                </>
            ) : (
                <>
                    <div className="flex justify-between items-center mb-2">
                        <h3 className="text-sm font-semibold text-primary-600 dark:text-primary-400 uppercase tracking-wider">Translation</h3>
                        <div className="flex items-center divide-x divide-slate-300 dark:divide-slate-700">
                            <div className="flex items-center gap-1 pr-2">
                                {isAudioSupported && (
                                    <>
                                        <button onClick={onGenerateAudio} disabled={isGeneratingAudio} className="p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-300/50 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-white disabled:opacity-50 transition-colors" aria-label="Listen to translation">
                                            {isGeneratingAudio ? <Icon name="spinner" className="w-5 h-5"/> : <Icon name="volume-up" className="w-5 h-5"/>}
                                        </button>
                                        <a
                                            href={audioUrl || undefined}
                                            download="ai_translator_audio.mp3"
                                            onClick={(e) => !audioUrl && e.preventDefault()}
                                            aria-disabled={!audioUrl}
                                            className={`p-1.5 rounded-full text-slate-500 dark:text-slate-400 transition-colors ${!audioUrl ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-300/50 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-white'}`}
                                            aria-label="Download audio"
                                        >
                                            <Icon name="download" className="w-5 h-5"/>
                                        </a>
                                    </>
                                )}
                                <button onClick={() => handleCopy(result.translation, 'translation')} className="relative p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-300/50 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-white transition-colors" aria-label="Copy translation">
                                    <Icon name="copy" className="w-5 h-5"/>
                                    {showCopied && copiedTarget === 'translation' && <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-xs bg-slate-800 text-white px-2 py-1 rounded">Copied!</div>}
                                </button>
                            </div>
                            <div className="pl-2">
                                <button onClick={onClear} className="p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-300/50 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-white transition-colors" aria-label="Clear output">
                                    <Icon name="clear" className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    </div>
                    {audioError && <p className="text-xs text-red-500 dark:text-red-400 mb-2">{audioError}</p>}
                    <p className="text-slate-900 dark:text-slate-50 text-lg mb-4 min-h-[2.5rem]">{result.translation}</p>
                    
                    {result.latinScript && (
                        <div className="border-t border-slate-300/50 dark:border-slate-700/50 pt-3">
                            <div className="flex justify-between items-center mb-2">
                                <h3 className="text-sm font-semibold text-primary-600 dark:text-primary-400 uppercase tracking-wider">Latin Script</h3>
                                <button onClick={() => handleCopy(result.latinScript, 'latin')} className="relative p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-300/50 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-white transition-colors" aria-label="Copy latin script">
                                    <Icon name="copy" className="w-5 h-5"/>
                                    {showCopied && copiedTarget === 'latin' && <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-xs bg-slate-800 text-white px-2 py-1 rounded">Copied!</div>}
                                </button>
                            </div>
                            <p className="text-slate-600 dark:text-slate-300 font-mono">{result.latinScript}</p>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};


const App: React.FC = () => {
    const [activeTab, setActiveTab] = useState<Tab>('text');
    const [inputText, setInputText] = useState<string>('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string>('');
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [translationResult, setTranslationResult] = useState<TranslationResult | null>(null);
    const [sourceLang, setSourceLang] = useState<string>(AUTO_LANGUAGE.code);
    const [targetLang, setTargetLang] = useState<string>('te-IN');
    const [isExtracting, setIsExtracting] = useState<boolean>(false);
    const [isTranslating, setIsTranslating] = useState<boolean>(false);
    const [isTranscribing, setIsTranscribing] = useState<boolean>(false);
    const [transcriptionError, setTranscriptionError] = useState<string | null>(null);
    const [isDetectingLang, setIsDetectingLang] = useState<boolean>(false);
    const [detectedLangDisplayName, setDetectedLangDisplayName] = useState<string | null>(null);
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [theme, setTheme] = useState<Theme>(() => {
        if (typeof window !== 'undefined') {
            if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                return 'dark';
            }
        }
        return 'light';
    });
    const [colorTheme, setColorTheme] = useState<string>(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(THEME_STORAGE_KEY) || 'theme-fuchsia';
        }
        return 'theme-fuchsia';
    });
    const [currentAnimation, setCurrentAnimation] = useState<AnimationOption['constructorName']>(() => {
        if (typeof window !== 'undefined') {
            return (localStorage.getItem(ANIMATION_STORAGE_KEY) as AnimationOption['constructorName']) || 'CELLS';
        }
        return 'CELLS';
    });

    const [micPermission, setMicPermission] = useState<MicPermission>('prompt');
    
    // New state for audio generation
    const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [audioError, setAudioError] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const vantaEffect = useRef<any>(null);
    
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const audioInputRef = useRef<HTMLInputElement>(null);
    const detectionTimeoutRef = useRef<number | null>(null);
    
    const handleRecordingComplete = useCallback(async (audioBlob: Blob) => {
        setIsTranscribing(true);
        setTranscriptionError(null);

        try {
            const transcribedText = await transcribeAudioBlob(audioBlob);
            setInputText(transcribedText);
            if (transcribedText) {
                setActiveTab('text');
            } else {
                setTranscriptionError("Transcription was successful but resulted in empty text. Please try again.");
                setActiveTab('audio'); // stay on audio tab to show error
            }
        } catch (error) {
            console.error("Live transcription failed:", error);
            const message = error instanceof Error ? error.message : "An unknown error occurred.";
            const fullError = `Error: ${message}`;
            setTranscriptionError(fullError);
        } finally {
            setIsTranscribing(false);
        }
    }, []);
    
    const { isListening, startListening, stopListening, error: speechError, hasRecognitionSupport } = useSpeechToText({ onRecordingComplete: handleRecordingComplete });

    useEffect(() => {
        localStorage.setItem(ANIMATION_STORAGE_KEY, currentAnimation);
    }, [currentAnimation]);

    useEffect(() => {
        const root = window.document.documentElement;

        // 1. Handle light/dark mode
        root.classList.remove(theme === 'dark' ? 'light' : 'dark');
        root.classList.add(theme);
        localStorage.setItem('theme', theme);

        // 2. Handle color theme
        THEMES.forEach(t => root.classList.remove(t.className));
        root.classList.add(colorTheme);
        localStorage.setItem(THEME_STORAGE_KEY, colorTheme);
        
        // 3. Update background
        const vantaBgEl = document.getElementById('vanta-bg');

        const destroyVanta = () => {
            if (vantaEffect.current) {
                try {
                    vantaEffect.current.destroy();
                    vantaEffect.current = null;
                } catch (e) {
                    console.error("Vanta.js cleanup failed:", e);
                }
            }
        };

        const applyStaticFallback = () => {
            destroyVanta();
            document.body.classList.add(theme === 'dark' ? 'static-bg-dark' : 'static-bg-light');
        };

        const getVantaOptions = (
            animationName: AnimationOption['constructorName'], 
            mode: 'light' | 'dark', 
            themeClassName: string
        ) => {
            const activeTheme = THEMES.find(t => t.className === themeClassName) || THEMES[0];
            const colors = mode === 'dark' ? activeTheme.vanta.dark : activeTheme.vanta.light;
            
            const common = {
                mouseControls: true,
                touchControls: true,
                gyroControls: false,
                minHeight: 200.00,
                minWidth: 200.00,
                scale: 1.00,
                scaleMobile: 1.00,
            };

            const darkBgColor = 0x171e2e;
            const lightBgColor = 0xf8fafc;

            switch (animationName) {
                case 'CELLS':
                    return { ...common, color1: colors.color1, color2: colors.color2, size: 5.00 };
                case 'WAVES':
                    return { ...common, color: colors.color1, shininess: 30, waveHeight: 15, waveSpeed: 0.75, zoom: 0.9 };
                case 'NET':
                    return { ...common, color: colors.color1, backgroundColor: colors.color2, maxDistance: 22.00, spacing: 18.00 };
                case 'HALO':
                    return { ...common, baseColor: colors.color1, backgroundColor: colors.color2, amplitudeFactor: 0.7, size: 1.2 };
                case 'RINGS':
                    return { ...common, color: colors.color1, backgroundColor: colors.color2 };
                case 'FOG':
                    return { ...common, highlightColor: colors.color1, midtoneColor: colors.color2, lowlightColor: colors.color2, baseColor: mode === 'dark' ? darkBgColor : lightBgColor, blurFactor: 0.6, speed: 1.5, zoom: 0.8 };
                default:
                    return { ...common, color1: colors.color1, color2: colors.color2 };
            }
        };

        // Clear all possible background classes
        document.body.classList.remove('static-bg-light', 'static-bg-dark', 'solid-bg-light', 'solid-bg-dark');

        if (currentAnimation === 'NONE') {
            destroyVanta();
            if (vantaBgEl) vantaBgEl.style.display = 'none';
            document.body.classList.add(theme === 'dark' ? 'solid-bg-dark' : 'solid-bg-light');
        } else {
            if (vantaBgEl) vantaBgEl.style.display = 'block';

            const checkWebGL = () => {
                try {
                    const canvas = document.createElement('canvas');
                    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
                } catch (e) { return false; }
            };
            
            const vantaConstructor = window.VANTA ? window.VANTA[currentAnimation] : null;
            const canUseVanta = checkWebGL() && vantaConstructor && window.THREE;

            if (canUseVanta) {
                destroyVanta();
                try {
                    const options = getVantaOptions(currentAnimation, theme, colorTheme);
                    vantaEffect.current = vantaConstructor({ el: "#vanta-bg", ...options });
                } catch (e) {
                    console.error(`Vanta.js [${currentAnimation}] initialization failed:`, e);
                    vantaEffect.current = null;
                    applyStaticFallback();
                }
            } else {
                if (!checkWebGL()) {
                    console.warn("WebGL is not supported. Using static background.");
                } else if (!vantaConstructor || !window.THREE) {
                    console.warn(`Vanta.js [${currentAnimation}] script not loaded. Using static background.`);
                }
                applyStaticFallback();
            }
        }

        return () => {
            destroyVanta();
        };
    }, [theme, colorTheme, currentAnimation]);
    
    useEffect(() => {
        try {
            const storedHistory = localStorage.getItem(HISTORY_STORAGE_KEY);
            if (storedHistory) {
                setHistory(JSON.parse(storedHistory));
            }
        } catch (error) {
            console.error("Failed to load history from localStorage", error);
            setHistory([]);
        }
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
        } catch (error) {
            console.error("Failed to save history to localStorage", error);
        }
    }, [history]);
    
    useEffect(() => {
        return () => {
            if (audioUrl) {
                URL.revokeObjectURL(audioUrl);
            }
        };
    }, [audioUrl]);


    useEffect(() => {
        if (navigator.permissions && typeof navigator.permissions.query === 'function') {
            navigator.permissions.query({ name: 'microphone' as PermissionName }).then((permissionStatus) => {
                setMicPermission(permissionStatus.state as MicPermission);
                permissionStatus.onchange = () => {
                    setMicPermission(permissionStatus.state as MicPermission);
                };
            }).catch(err => {
                console.warn('Could not query microphone permission status.', err);
            });
        }
    }, []);

    useEffect(() => {
        if (detectionTimeoutRef.current) {
            clearTimeout(detectionTimeoutRef.current);
        }

        if (sourceLang !== 'auto' || inputText.trim().length < 5) {
            setIsDetectingLang(false);
            if (sourceLang !== 'auto') {
                // Keep displaying the detected name until the user manually changes something
            }
            return;
        }

        setIsDetectingLang(true);
        setDetectedLangDisplayName("Detecting...");

        detectionTimeoutRef.current = window.setTimeout(async () => {
            const detectedResult = await detectLanguage(inputText);
            setIsDetectingLang(false);
            if (detectedResult) {
                const detectedCode = detectedResult.languageCode.toLowerCase();
                const matchingLang = SUPPORTED_LANGUAGES.find(l => l.code.toLowerCase() === detectedCode) || 
                                     SUPPORTED_LANGUAGES.find(l => l.code.toLowerCase().startsWith(detectedCode + '-'));

                if (matchingLang) {
                    setSourceLang(matchingLang.code);
                    if (detectedResult.isTransliterated && detectedResult.colloquialName) {
                        setDetectedLangDisplayName(`${detectedResult.colloquialName} (Detected)`);
                    } else {
                         setDetectedLangDisplayName(`${matchingLang.name} (Detected)`);
                    }
                } else {
                    setDetectedLangDisplayName(null);
                }
            } else {
                setDetectedLangDisplayName(null);
            }
        }, 500); // Reduced delay for faster response

        return () => {
            if (detectionTimeoutRef.current) {
                clearTimeout(detectionTimeoutRef.current);
            }
        };
    }, [inputText, sourceLang]);

    const isLoading = isExtracting || isTranslating || isTranscribing;

    const clearAudio = useCallback(() => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      setAudioUrl(null);
      setAudioError(null);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    }, [audioUrl]);

    const handleTranslate = useCallback(async () => {
        if (isLoading) return;

        setTranslationResult(null);
        clearAudio();
        let textToProcess = inputText;
        
        try {
            if (imageFile && !textToProcess.trim()) {
                setIsExtracting(true);
                const extractedText = await extractTextFromImage(imageFile);
                setInputText(extractedText);
                textToProcess = extractedText;
                setIsExtracting(false);
            }
            
            if (!textToProcess.trim()) return;

            setIsTranslating(true);
            const sourceLanguage = [AUTO_LANGUAGE, ...SUPPORTED_LANGUAGES].find(l => l.code === sourceLang) || AUTO_LANGUAGE;
            const targetLanguage = SUPPORTED_LANGUAGES.find(l => l.code === targetLang)!;
            const result = await getTranslation(textToProcess, sourceLanguage, targetLanguage);
            setTranslationResult(result);
            setIsTranslating(false);

            if (result && !result.translation.startsWith('Error:')) {
                const newHistoryItem: HistoryItem = {
                    id: new Date().toISOString() + Math.random(),
                    sourceLang: sourceLang,
                    targetLang: targetLang,
                    inputText: textToProcess,
                    result: result,
                    timestamp: Date.now()
                };
                setHistory(prev => [newHistoryItem, ...prev].slice(0, HISTORY_LIMIT));
            }

        } catch (error) {
            console.error("An error occurred during the translation process:", error);
            const errorMessage = error instanceof Error ? `Error: ${error.message}` : "An unexpected error occurred.";
            setTranslationResult({ translation: errorMessage, latinScript: '' });
            setIsExtracting(false);
            setIsTranslating(false);
        }
    }, [inputText, imageFile, sourceLang, targetLang, isLoading, setHistory, clearAudio]);

    const handleSwapLanguages = () => {
        if (sourceLang === 'auto') return;
        setDetectedLangDisplayName(null);
        const currentResult = translationResult;
        setInputText(currentResult?.translation || '');
        setTranslationResult({
            translation: inputText,
            latinScript: '',
        });
        setSourceLang(targetLang);
        setTargetLang(sourceLang);
        clearAudio();
    };

    const handleClearAll = () => {
        setInputText('');
        setTranslationResult(null);
        setImageFile(null);
        setImagePreview('');
        setAudioFile(null);
        if (isListening) stopListening();
        setTranscriptionError(null);
        setSourceLang(AUTO_LANGUAGE.code);
        setDetectedLangDisplayName(null);
        clearAudio();
    };
    
    const handleClearOutput = () => {
      setTranslationResult(null);
      clearAudio();
    }
    
    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if(e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setImageFile(file);
            setAudioFile(null);
            setImagePreview(URL.createObjectURL(file));
            setInputText('');
            setTranslationResult(null);
            clearAudio();
        }
    }
    
    const handleAudioFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if(e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setAudioFile(file);
            setImageFile(null);
            setInputText('');
            setTranslationResult(null);
            setTranscriptionError(null);
            clearAudio();
            setIsTranscribing(true);

            try {
                const transcribedText = await transcribeAudio(file);
                setInputText(transcribedText);
                setActiveTab('text');
            } catch (error) {
                console.error("Audio transcription failed:", error);
                const message = error instanceof Error ? error.message : "An unknown error occurred.";
                const fullError = `Failed to transcribe audio. ${message}`;
                setTranscriptionError(fullError);
                setTranslationResult({ translation: `Error: ${fullError}`, latinScript: '' });
            } finally {
                setIsTranscribing(false);
                setAudioFile(null);
                if (audioInputRef.current) {
                    audioInputRef.current.value = "";
                }
            }
        }
    }

    const handleDeleteHistoryItem = (id: string) => {
        setHistory(prev => prev.filter(item => item.id !== id));
    };

    const handleClearAllHistory = () => {
        setHistory([]);
    };

    const languageNameMap = useMemo(() => {
        const map: { [key: string]: string } = {};
        [AUTO_LANGUAGE, ...SUPPORTED_LANGUAGES].forEach(lang => {
            map[lang.code] = lang.name;
        });
        return map;
    }, []);

    const handleExportHistory = useCallback(() => {
        if (history.length === 0) return;

        const escapeCsvCell = (cell: string | number | null | undefined): string => {
            const strCell = String(cell ?? '');
            if (/[",\n]/.test(strCell)) {
                return `"${strCell.replace(/"/g, '""')}"`;
            }
            return strCell;
        };

        const headers = ['Timestamp', 'Source Language', 'Target Language', 'Input Text', 'Translated Text', 'Latin Script'];
        const csvContent = [
            headers.join(','),
            ...history.map(item => [
                escapeCsvCell(new Date(item.timestamp).toLocaleString()),
                escapeCsvCell(languageNameMap[item.sourceLang] || item.sourceLang),
                escapeCsvCell(languageNameMap[item.targetLang] || item.targetLang),
                escapeCsvCell(item.inputText),
                escapeCsvCell(item.result.translation),
                escapeCsvCell(item.result.latinScript),
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        const date = new Date().toISOString().split('T')[0];
        link.setAttribute('href', url);
        link.setAttribute('download', `ai_translator_history_${date}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [history, languageNameMap]);


    const handleReuseHistoryItem = (item: HistoryItem) => {
        setDetectedLangDisplayName(null);
        setInputText(item.inputText);
        setSourceLang(item.sourceLang);
        setTargetLang(item.targetLang);
        setTranslationResult(item.result);
        setImageFile(null);
        setImagePreview('');
        setAudioFile(null);
        setActiveTab('text');
        clearAudio();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSourceLangChange = (newLangCode: string) => {
        setSourceLang(newLangCode);
        setDetectedLangDisplayName(null);
        if (newLangCode !== 'auto' && detectionTimeoutRef.current) {
            clearTimeout(detectionTimeoutRef.current);
            setIsDetectingLang(false);
        }
    };

    const handleMicButtonClick = () => {
        if (isListening) {
            stopListening();
        } else {
            handleClearAll();
            startListening();
        }
    };
    
    const handleGenerateAudio = async () => {
        if (!translationResult?.translation || !isAudioSupportedForLang(targetLang)) return;

        setIsGeneratingAudio(true);
        clearAudio();
        
        try {
            const voice = languageToVoiceMap[targetLang];
            const audioBlob = await generateAudioFromText(translationResult.translation, voice);
            const url = URL.createObjectURL(audioBlob);
            setAudioUrl(url);
            
            audioRef.current = new Audio(url);
            audioRef.current.play();

        } catch (error) {
            console.error("Audio generation failed.", error);
            const message = error instanceof Error ? error.message : "An unknown error occurred.";
            setAudioError(`Audio Error: ${message}`);
        } finally {
            setIsGeneratingAudio(false);
        }
    };

    const getRecordingStatusText = () => {
        if (isMicBlocked) return "Microphone access is blocked.";
        if (speechError) return `Error: ${speechError}`;
        if (isListening) return "Recording...";
        if (isTranscribing) return "Transcribing audio...";
        if (transcriptionError) return transcriptionError;
        return "Tap to record";
    };

    const sourceLanguageOptions = useMemo(() => {
        return [AUTO_LANGUAGE, ...SUPPORTED_LANGUAGES];
    }, []);
    
    const getSourceLangDisplayName = () => {
        if (isDetectingLang) return "Detecting...";
        if (detectedLangDisplayName) return detectedLangDisplayName;
        return null;
    }

    const TabButton: React.FC<{tab: Tab, label: string, icon: 'translate' | 'microphone' | 'camera'}> = ({tab, label, icon}) => (
        <button 
            onClick={() => setActiveTab(tab)} 
            className={`flex-1 flex items-center justify-center gap-2 px-3 py-3 text-sm font-medium transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-slate-950 focus:ring-primary-500 rounded-t-lg ${activeTab === tab ? 'text-primary-600 dark:text-primary-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}
        >
            <Icon name={icon} className="w-5 h-5"/>
            <span className="hidden sm:inline">{label}</span>
        </button>
    )
    
    const canTranslate = (inputText.trim().length > 0 || imageFile) && !isLoading;
    const isMicBlocked = micPermission === 'denied';

    const getButtonText = () => {
      if (isTranscribing) return 'Transcribing...';
      if (isExtracting) return 'Extracting...';
      if (isTranslating) return 'Translating...';
      if (activeTab === 'camera' && imageFile) return 'Translate Image';
      return 'Translate';
    }
    
    return (
        <div className="min-h-screen text-slate-800 dark:text-slate-200 p-2 sm:p-4 lg:p-6 flex flex-col items-center font-sans">
            <header className="w-full max-w-3xl mx-auto mb-6 sm:mb-8 flex flex-col items-center gap-4">
                <div className="text-center">
                    <h1 className="text-4xl sm:text-5xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary-500 to-pink-500 dark:from-primary-400 dark:to-pink-400 pb-1 sm:pb-2">
                        AI Translator
                    </h1>
                    <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm sm:text-base">Translate Text, Voice, and Images with AI</p>
                </div>
                <div className="flex items-center gap-2">
                     <ThemeSelector currentTheme={colorTheme} onChangeTheme={setColorTheme} currentMode={theme} />
                    <AnimationSelector
                        currentAnimation={currentAnimation}
                        onChangeAnimation={setCurrentAnimation}
                        isAnimated={currentAnimation !== 'NONE'}
                    />
                    <button 
                        onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} 
                        className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-950 focus:ring-primary-500"
                        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                    >
                        <Icon name={theme === 'light' ? 'moon' : 'sun'} className="w-6 h-6" />
                    </button>
                </div>
            </header>

            <main className="w-full max-w-3xl mx-auto">
                <div className="bg-white/50 dark:bg-slate-850/50 rounded-xl shadow-2xl backdrop-blur-lg border border-white/30 dark:border-slate-800/50">
                    <div className="p-4 sm:p-6">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-4 mb-4">
                            <div className="flex-1">
                                <LanguageSelector
                                    id="source-lang"
                                    value={sourceLang}
                                    onChange={handleSourceLangChange}
                                    options={sourceLanguageOptions}
                                    disabled={isDetectingLang && sourceLang === 'auto'}
                                    overrideName={getSourceLangDisplayName()}
                                />
                            </div>
                            <div className="flex-shrink-0 mx-auto sm:mx-0">
                                <button
                                    onClick={handleSwapLanguages}
                                    disabled={sourceLang === 'auto'}
                                    className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 hover:rotate-180"
                                    aria-label="Swap languages"
                                >
                                    <Icon name="swap" className="w-5 h-5"/>
                                </button>
                            </div>
                            <div className="flex-1">
                                <LanguageSelector
                                    id="target-lang"
                                    value={targetLang}
                                    onChange={setTargetLang}
                                    options={SUPPORTED_LANGUAGES.filter(lang => lang.code !== sourceLang)}
                                />
                            </div>
                        </div>
                        
                        <div className="border-b border-slate-300/70 dark:border-slate-700/70 flex">
                            <TabButton tab="text" label="Text" icon="translate" />
                            <TabButton tab="audio" label="Audio" icon="microphone" />
                            <TabButton tab="camera" label="Camera" icon="camera" />
                        </div>
                    </div>

                    <div className="bg-white/20 dark:bg-slate-800/30 rounded-b-xl p-4 sm:p-6 relative">
                        {activeTab === 'text' && (
                             <>
                                <textarea
                                    value={inputText}
                                    onChange={(e) => {
                                      setInputText(e.target.value)
                                      clearAudio();
                                    }}
                                    placeholder="Enter text..."
                                    className="w-full h-36 p-0 bg-transparent text-slate-900 dark:text-slate-100 rounded-lg resize-none focus:outline-none text-lg placeholder:text-slate-500 dark:placeholder:text-slate-400"
                                    maxLength={INPUT_CHAR_LIMIT}
                                />
                                <div className="absolute bottom-4 right-4 text-xs text-slate-500 dark:text-slate-500">
                                    {inputText.length} / {INPUT_CHAR_LIMIT}
                                </div>
                             </>
                        )}
                        {activeTab === 'audio' && (
                            <div className="h-48 flex flex-col items-center justify-center gap-4 text-center">
                               {isTranscribing ? (
                                    <>
                                        <Icon name="spinner" className="w-8 h-8 text-primary-500" />
                                        <p className="text-slate-700 dark:text-slate-200 text-lg px-4">
                                            {getRecordingStatusText()}
                                        </p>
                                    </>
                               ) : (
                                    <>
                                        <button onClick={handleMicButtonClick} 
                                                disabled={isMicBlocked || !hasRecognitionSupport}
                                                className={`flex items-center justify-center w-20 h-20 rounded-full transition-all duration-300 shadow-lg ${isListening ? 'bg-red-500 animate-pulse' : (isMicBlocked ? 'bg-slate-400 dark:bg-slate-600 cursor-not-allowed' : 'bg-primary-600 hover:bg-primary-700')}`}
                                                aria-label={isListening ? 'Stop recording' : (isMicBlocked ? 'Microphone blocked' : 'Start recording')}
                                        >
                                           <Icon name={isListening ? "stop-circle" : "microphone"} className="w-10 h-10 text-white" />
                                        </button>
                                       
                                        <p className="text-slate-500 dark:text-slate-400 text-sm h-5 px-4">
                                            {getRecordingStatusText()}
                                        </p>

                                        {!isListening && (
                                            <>
                                                <div className="text-slate-500 dark:text-slate-500 text-xs my-1">OR</div>
                                                <button onClick={() => audioInputRef.current?.click()} className="flex items-center gap-2 px-3 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded-lg transition-colors text-sm text-slate-800 dark:text-slate-200">
                                                    <Icon name="upload" className="w-4 h-4"/>
                                                    <span>Upload Audio File</span>
                                                </button>
                                                <input type="file" accept="audio/*" ref={audioInputRef} onChange={handleAudioFileChange} className="hidden" />
                                            </>
                                        )}
                                    </>
                                )}
                            </div>
                        )}
                        {activeTab === 'camera' && (
                           <div className="h-36 flex flex-col items-center justify-center gap-2">
                             {imagePreview ? (
                               <img src={imagePreview} alt="Preview" className="h-full w-auto object-contain rounded-md"/>
                             ) : (
                                <>
                                  <button onClick={() => cameraInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 rounded-lg transition-colors text-slate-800 dark:text-slate-200">
                                      <Icon name="camera" className="w-5 h-5"/>
                                      <span>Scan Text with Camera</span>
                                  </button>
                                  <input type="file" accept="image/*" ref={cameraInputRef} onChange={handleImageChange} className="hidden" />
                                </>
                             )}
                           </div>
                        )}
                        { (inputText || imageFile || audioFile) && !isTranscribing && !isListening && (
                             <button onClick={handleClearAll} className="absolute top-4 right-4 p-1.5 rounded-full text-slate-500 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 dark:hover:text-slate-200 transition-colors" aria-label="Clear input">
                                 <Icon name="clear" className="w-5 h-5" />
                             </button>
                         )}
                    </div>
                    
                    <div className="px-4 sm:px-6 pt-4 pb-6">
                        <button
                            onClick={handleTranslate}
                            disabled={!canTranslate}
                            className="w-full flex items-center justify-center gap-2 px-8 py-3 bg-gradient-to-r from-primary-500 to-pink-500 text-white font-semibold rounded-lg shadow-lg hover:shadow-xl hover:from-primary-600 hover:to-pink-600 disabled:opacity-60 disabled:cursor-not-allowed disabled:shadow-lg transition-all duration-200 transform hover:-translate-y-0.5 active:translate-y-0"
                        >
                            {isLoading ? <Icon name="spinner" className="w-5 h-5" /> : <Icon name="translate" className="w-5 h-5" />}
                            <span>{getButtonText()}</span>
                        </button>
                    </div>

                    <div className="px-4 sm:px-6 pb-6">
                        <OutputArea 
                            result={translationResult} 
                            isLoading={isLoading} 
                            targetLang={targetLang} 
                            onClear={handleClearOutput} 
                            onGenerateAudio={handleGenerateAudio}
                            isGeneratingAudio={isGeneratingAudio}
                            audioUrl={audioUrl}
                            audioError={audioError}
                            isAudioSupported={isAudioSupportedForLang(targetLang)}
                        />
                    </div>
                </div>
                <HistoryPanel
                    history={history}
                    languageNameMap={languageNameMap}
                    onDelete={handleDeleteHistoryItem}
                    onClearAll={handleClearAllHistory}
                    onReuse={handleReuseHistoryItem}
                    onExport={handleExportHistory}
                />
            </main>
            <footer className="mt-8 text-center text-xs text-slate-500 dark:text-slate-400">
                <a
                    href="https://edharma-portfolio.vercel.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center group"
                    aria-label="Dharma's Portfolio"
                >
                    <span className="group-hover:text-primary-500 dark:group-hover:text-primary-400 transition-colors duration-200">
                        © 2025 AI Translator. Developed by Dharma
                    </span>
                    <Icon name="heart" className="w-5 h-5 ml-2 text-primary-500 dark:text-primary-400 group-hover:animate-pulse-heart" />
                </a>
            </footer>
        </div>
    );
};

export default App;