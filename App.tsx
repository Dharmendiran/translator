import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { Language, TranslationResult, HistoryItem } from './types';
import { AUTO_LANGUAGE, SUPPORTED_LANGUAGES, INPUT_CHAR_LIMIT } from './constants';
import { getTranslation, detectLanguage, correctGrammar, extractTextFromImage } from './services/geminiService';
import LanguageSelector from './components/LanguageSelector';
import Icon from './components/Icon';
import HistoryPanel from './components/HistoryPanel';
import { useSpeechToText } from './hooks/useSpeechToText';
import { useTTS } from './hooks/useTTS';
import OutputSkeleton from './components/OutputSkeleton';
import ToggleSwitch from './components/ToggleSwitch';

type Tab = 'text' | 'audio' | 'camera';
type Theme = 'light' | 'dark';
type MicPermission = 'prompt' | 'granted' | 'denied';

const HISTORY_STORAGE_KEY = 'translationHistory';
const HISTORY_LIMIT = 50;


interface OutputAreaProps {
    result: TranslationResult | null;
    isLoading: boolean;
    targetLang: string;
    onClear: () => void;
    tts: ReturnType<typeof useTTS>;
}


const OutputArea: React.FC<OutputAreaProps> = ({ result, isLoading, targetLang, onClear, tts }) => {
    const [showCopied, setShowCopied] = useState(false);
    const [copiedTarget, setCopiedTarget] = useState<'translation' | 'latin' | null>(null);
    const { speak, isSpeaking, isLangSupported } = tts;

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

    const handleListen = () => {
        if (result?.translation) {
            speak(result.translation, targetLang);
        }
    };

    const handleDownload = () => {
        alert("Audio file download is not supported by browsers yet. This feature is coming soon!");
    };
    
    const hasError = result?.translation.startsWith('Error:');
    const audioSupported = isLangSupported(targetLang);

    if (isLoading) {
        return <OutputSkeleton />;
    }

    if (!result || (!result.translation && !result.latinScript)) {
        return (
            <div className="flex items-center justify-center h-48 bg-slate-100 dark:bg-slate-800/30 rounded-lg p-4 border-2 border-dashed border-slate-300 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-500">Translation will appear here</p>
            </div>
        );
    }

    return (
        <div className={`relative bg-slate-100 dark:bg-slate-800 rounded-lg p-4 border ${hasError ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'}`}>
            {hasError ? (
                <>
                    <div className="pr-10">
                        <p className="text-red-500 dark:text-red-400">{result.translation}</p>
                    </div>
                    <button onClick={onClear} className="absolute top-2 right-2 p-1.5 rounded-full text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 transition-colors" aria-label="Clear output">
                         <Icon name="clear" className="w-5 h-5" />
                    </button>
                </>
            ) : (
                <>
                    <div className="flex justify-between items-center mb-2">
                        <h3 className="text-sm font-semibold text-pink-500 dark:text-pink-400 uppercase">Translation</h3>
                        <div className="flex items-center divide-x divide-slate-300 dark:divide-slate-700">
                            <div className="flex items-center gap-1 pr-2">
                                {audioSupported ? (
                                    <>
                                        <button onClick={handleListen} disabled={isSpeaking} className="p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white disabled:opacity-50 transition-colors" aria-label="Listen to translation">
                                            <Icon name="volume-up" className="w-5 h-5"/>
                                        </button>
                                        <button onClick={handleDownload} className="p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors" aria-label="Download audio">
                                            <Icon name="download" className="w-5 h-5"/>
                                        </button>
                                    </>
                                ) : (
                                    <span className="text-xs text-slate-500 dark:text-slate-400 pr-2">Audio not supported for this language</span>
                                )}
                                <button onClick={() => handleCopy(result.translation, 'translation')} className="relative p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors" aria-label="Copy translation">
                                    <Icon name="copy" className="w-5 h-5"/>
                                    {showCopied && copiedTarget === 'translation' && <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-xs bg-slate-800 text-white px-2 py-1 rounded">Copied!</div>}
                                </button>
                            </div>
                            <div className="pl-2">
                                <button onClick={onClear} className="p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors" aria-label="Clear output">
                                    <Icon name="clear" className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    </div>
                    <p className="text-slate-900 dark:text-slate-100 text-lg mb-4 min-h-[2.5rem]">{result.translation}</p>
                    
                    <div className="border-t border-slate-300 dark:border-slate-700 pt-3">
                        <div className="flex justify-between items-center mb-2">
                            <h3 className="text-sm font-semibold text-pink-500 dark:text-pink-400 uppercase">Latin Script</h3>
                            <button onClick={() => handleCopy(result.latinScript, 'latin')} className="relative p-1.5 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white transition-colors" aria-label="Copy latin script">
                                <Icon name="copy" className="w-5 h-5"/>
                                {showCopied && copiedTarget === 'latin' && <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-xs bg-slate-800 text-white px-2 py-1 rounded">Copied!</div>}
                            </button>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 font-mono">{result.latinScript}</p>
                    </div>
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
    const [targetLang, setTargetLang] = useState<string>('te');
    const [isExtracting, setIsExtracting] = useState<boolean>(false);
    const [isCorrecting, setIsCorrecting] = useState<boolean>(false);
    const [isTranslating, setIsTranslating] = useState<boolean>(false);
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
    const [micPermission, setMicPermission] = useState<MicPermission>('prompt');
    const [isCorrectionEnabled, setIsCorrectionEnabled] = useState<boolean>(true);
    
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const audioInputRef = useRef<HTMLInputElement>(null);
    const detectionTimeoutRef = useRef<number | null>(null);
    const wasListeningRef = useRef<boolean>(false);
    const tts = useTTS();
    
    useEffect(() => {
        const root = window.document.documentElement;
        root.classList.remove(theme === 'dark' ? 'light' : 'dark');
        root.classList.add(theme);
        localStorage.setItem('theme', theme);
    }, [theme]);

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

    // Effect for auto language detection
    useEffect(() => {
        if (detectionTimeoutRef.current) {
            clearTimeout(detectionTimeoutRef.current);
        }

        if (sourceLang !== 'auto' || inputText.trim().length < 5) {
            setIsDetectingLang(false);
            return;
        }

        setIsDetectingLang(true);
        setDetectedLangDisplayName(null);

        detectionTimeoutRef.current = window.setTimeout(async () => {
            const detectedResult = await detectLanguage(inputText);
            setIsDetectingLang(false);
            if (detectedResult) {
                if (detectedResult.isTransliterated && detectedResult.colloquialName) {
                    setSourceLang(detectedResult.languageCode);
                    setDetectedLangDisplayName(`${detectedResult.colloquialName} (Detected)`);
                } else if (SUPPORTED_LANGUAGES.some(l => l.code === detectedResult.languageCode)) {
                    setSourceLang(detectedResult.languageCode);
                    setDetectedLangDisplayName(null);
                }
            }
        }, 1200); // 1200ms debounce delay to prevent rate-limiting

        return () => {
            if (detectionTimeoutRef.current) {
                clearTimeout(detectionTimeoutRef.current);
            }
        };
    }, [inputText, sourceLang]);
    
    const onTranscript = useCallback((text: string) => {
      setInputText(prev => (prev ? prev.trim() + ' ' + text : text));
    }, []);

    const { isListening, transcript, startListening, stopListening, error: speechError } = useSpeechToText({ onTranscript });

    // Effect to switch to text tab after speech recognition is done
    useEffect(() => {
        if (wasListeningRef.current && !isListening && inputText.trim()) {
            setActiveTab('text');
        }
        wasListeningRef.current = isListening;
    }, [isListening, inputText]);


    const isLoading = isExtracting || isCorrecting || isTranslating;

    const handleTranslate = useCallback(async () => {
        if (isLoading) return;

        setTranslationResult(null);
        let textToProcess = inputText;
        
        try {
            // Step 1: Text Extraction (if image present and no text)
            if (imageFile && !textToProcess.trim()) {
                setIsExtracting(true);
                const extractedText = await extractTextFromImage(imageFile);
                setInputText(extractedText);
                textToProcess = extractedText;
                setIsExtracting(false);
            }
            
            // If there's no text after potential extraction, stop.
            if (!textToProcess.trim()) {
                return;
            }

            // Step 2: Grammar Correction
            let textToTranslate = textToProcess;
            if (isCorrectionEnabled) {
                setIsCorrecting(true);
                const correctedText = await correctGrammar(textToProcess);
                // Only update input text visually if it has changed.
                if (correctedText !== textToProcess) {
                    setInputText(correctedText);
                }
                textToTranslate = correctedText;
                setIsCorrecting(false);
            }

            // Step 3: Translation
            setIsTranslating(true);
            const sourceLanguage = [AUTO_LANGUAGE, ...SUPPORTED_LANGUAGES].find(l => l.code === sourceLang) || AUTO_LANGUAGE;
            const targetLanguage = SUPPORTED_LANGUAGES.find(l => l.code === targetLang)!;
            const result = await getTranslation(textToTranslate, sourceLanguage, targetLanguage);
            setTranslationResult(result);
setIsTranslating(false);

            // Step 4: Update History
            if (result && !result.translation.startsWith('Error:')) {
                const newHistoryItem: HistoryItem = {
                    id: new Date().toISOString() + Math.random(),
                    sourceLang: sourceLang,
                    targetLang: targetLang,
                    inputText: textToTranslate, // Use the final text that was sent for translation
                    result: result,
                    timestamp: Date.now()
                };
                setHistory(prev => [newHistoryItem, ...prev].slice(0, HISTORY_LIMIT));
            }

        } catch (error) {
            console.error("An error occurred during the translation process:", error);
            const errorMessage = error instanceof Error ? `Error: ${error.message}` : "An unexpected error occurred.";
            setTranslationResult({ translation: errorMessage, latinScript: '' });

            // Ensure all loading states are false on error
            setIsExtracting(false);
            setIsCorrecting(false);
            setIsTranslating(false);
        }
    }, [inputText, imageFile, sourceLang, targetLang, isLoading, isCorrectionEnabled, setHistory]);

    const handleSwapLanguages = () => {
        if (sourceLang === 'auto') return;
        setDetectedLangDisplayName(null);
        const currentResult = translationResult;
        setInputText(currentResult?.translation || '');
        setTranslationResult({
            translation: inputText,
            latinScript: '', // Let user re-translate for new latin script
        });
        setSourceLang(targetLang);
        setTargetLang(sourceLang);
    };

    const handleClearAll = () => {
        setInputText('');
        setTranslationResult(null);
        setImageFile(null);
        setImagePreview('');
        setAudioFile(null);
        if (isListening) stopListening();
        // Reset language detection state for the next translation
        setSourceLang(AUTO_LANGUAGE.code);
        setDetectedLangDisplayName(null);
    };
    
    const handleClearOutput = () => {
      setTranslationResult(null);
    }
    
    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if(e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setImageFile(file);
            setAudioFile(null);
            setImagePreview(URL.createObjectURL(file));
            setInputText('');
            setTranslationResult(null);
        }
    }
    
    const handleAudioFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if(e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setAudioFile(file);
            setImageFile(null);
            setInputText('');
        }
    }

    const handleDeleteHistoryItem = (id: string) => {
        setHistory(prev => prev.filter(item => item.id !== id));
    };

    const handleClearAllHistory = () => {
        setHistory([]);
    };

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
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const languageNameMap = useMemo(() => {
        const map: { [key: string]: string } = {};
        [AUTO_LANGUAGE, ...SUPPORTED_LANGUAGES].forEach(lang => {
            map[lang.code] = lang.name;
        });
        return map;
    }, []);

    const handleSourceLangChange = (newLangCode: string) => {
        setSourceLang(newLangCode);
        setDetectedLangDisplayName(null);
        // If user manually selects a language, stop any pending detection
        if (newLangCode !== 'auto' && detectionTimeoutRef.current) {
            clearTimeout(detectionTimeoutRef.current);
            setIsDetectingLang(false);
        }
    };

    const sourceLanguageOptions = useMemo(() => {
        return [AUTO_LANGUAGE, ...SUPPORTED_LANGUAGES];
    }, []);
    
    const getSourceLangDisplayName = () => {
        if(sourceLang !== 'auto') return detectedLangDisplayName;
        if(isDetectingLang) return "Detecting...";
        return null;
    }

    const TabButton: React.FC<{tab: Tab, label: string, icon: 'translate' | 'microphone' | 'camera'}> = ({tab, label, icon}) => (
        <button 
            onClick={() => setActiveTab(tab)} 
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-slate-900 focus:ring-pink-500 border-b-2 ${activeTab === tab ? 'border-pink-500 text-pink-500 font-semibold' : 'border-transparent text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-700 dark:hover:text-slate-200'}`}
        >
            <Icon name={icon} className="w-5 h-5"/>
            <span>{label}</span>
        </button>
    )
    
    const canTranslate = (inputText.trim().length > 0 || imageFile) && !isLoading;
    const isMicBlocked = micPermission === 'denied';

    const getButtonText = () => {
      if (isExtracting) return 'Extracting Text...';
      if (isCorrecting) return 'Correcting...';
      if (isTranslating) return 'Translating...';
      if (activeTab === 'camera' && imageFile) return 'Translate Image';
      return 'Translate';
    }

    return (
        <div className="min-h-screen text-slate-800 dark:text-slate-200 p-2 sm:p-4 lg:p-6 flex flex-col items-center font-sans">
            <header className="text-center mb-6 w-full max-w-2xl mx-auto relative">
                <h1 className="text-3xl sm:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-pink-500 to-fuchsia-500">AI Translator</h1>
                <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">Translate Text, Voice, and Images with AI</p>
                <div className="absolute top-0 right-0">
                    <button 
                        onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} 
                        className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-pink-500"
                        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                    >
                        <Icon name={theme === 'light' ? 'moon' : 'sun'} className="w-6 h-6" />
                    </button>
                </div>
            </header>

            <main className="w-full max-w-2xl mx-auto">
                <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl p-2 sm:p-4">
                    <div className="grid grid-cols-5 gap-2 items-center mb-4 px-2 sm:px-0">
                        <div className="col-span-2">
                             <LanguageSelector
                                id="source-lang"
                                value={sourceLang}
                                onChange={handleSourceLangChange}
                                options={sourceLanguageOptions}
                                disabled={isDetectingLang && sourceLang === 'auto'}
                                overrideName={getSourceLangDisplayName()}
                            />
                        </div>
                        <div className="flex justify-center">
                            <button
                                onClick={handleSwapLanguages}
                                disabled={sourceLang === 'auto'}
                                className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                                aria-label="Swap languages"
                            >
                                <Icon name="swap" className="w-5 h-5"/>
                            </button>
                        </div>
                        <div className="col-span-2">
                            <LanguageSelector
                                id="target-lang"
                                value={targetLang}
                                onChange={setTargetLang}
                                options={SUPPORTED_LANGUAGES.filter(lang => lang.code !== sourceLang)}
                            />
                        </div>
                    </div>
                    
                    <div className="flex">
                        <TabButton tab="text" label="Text" icon="translate" />
                        <TabButton tab="audio" label="Audio" icon="microphone" />
                        <TabButton tab="camera" label="Camera" icon="camera" />
                    </div>

                    <div className="bg-slate-100 dark:bg-slate-800/50 rounded-lg p-4 relative mt-4">
                        {activeTab === 'text' && (
                             <>
                                <textarea
                                    value={inputText}
                                    onChange={(e) => setInputText(e.target.value)}
                                    placeholder="Enter text..."
                                    className="w-full h-36 p-0 bg-transparent text-slate-900 dark:text-slate-100 rounded-lg resize-none focus:outline-none text-lg"
                                    maxLength={INPUT_CHAR_LIMIT}
                                />
                                <div className="absolute bottom-3 right-3 text-xs text-slate-500 dark:text-slate-500">
                                    {inputText.length} / {INPUT_CHAR_LIMIT}
                                </div>
                             </>
                        )}
                        {activeTab === 'audio' && (
                            <div className="h-48 flex flex-col items-center justify-center gap-2 text-center">
                               {isListening ? (
                                    <div className="h-16 flex items-center justify-center">
                                        <p className="text-slate-700 dark:text-slate-200 text-lg px-4">{transcript || '...'}</p>
                                    </div>
                               ) : (
                                    <button onClick={() => startListening(sourceLang)} 
                                            disabled={isMicBlocked}
                                            className={`flex items-center justify-center w-16 h-16 rounded-full transition-all duration-300 ${isMicBlocked ? 'bg-slate-400 dark:bg-slate-600 cursor-not-allowed' : 'bg-pink-600 hover:bg-pink-700'}`}
                                            aria-label={isMicBlocked ? 'Microphone blocked' : 'Start recording'}
                                    >
                                       <Icon name="microphone" className="w-8 h-8 text-white" />
                                    </button>
                               )}

                               {isListening && (
                                    <button onClick={stopListening} 
                                            className="flex items-center justify-center w-16 h-16 rounded-full transition-all duration-300 bg-red-500 animate-pulse"
                                            aria-label="Stop recording"
                                    >
                                       <Icon name="stop-circle" className="w-8 h-8 text-white" />
                                    </button>
                               )}
                               
                               <p className="text-slate-500 dark:text-slate-400 text-sm h-5">
                                {isMicBlocked ? "Microphone blocked" : (isListening ? "Listening..." : "Tap to record")}
                               </p>
                               {(isMicBlocked || speechError === 'not-allowed') && <p className="text-red-500 dark:text-red-400 text-xs px-4">Microphone access denied. Please allow permission in your browser settings.</p>}
                               {speechError && speechError !== 'not-allowed' && <p className="text-red-500 dark:text-red-400 text-xs px-4">Error: {speechError}. Please try again.</p>}

                                {!isListening && (
                                   <>
                                    <div className="text-slate-500 dark:text-slate-500 text-xs my-1">OR</div>
                                    <button onClick={() => audioInputRef.current?.click()} className="flex items-center gap-2 px-3 py-1.5 bg-slate-300 dark:bg-slate-700 hover:bg-slate-300/80 dark:hover:bg-slate-600 rounded-lg transition-colors text-sm text-slate-800 dark:text-slate-200">
                                        <Icon name="upload" className="w-4 h-4"/>
                                        <span>Upload Audio File</span>
                                    </button>
                                    <input type="file" accept="audio/*" ref={audioInputRef} onChange={handleAudioFileChange} className="hidden" />
                                    {audioFile && <p className="text-amber-500 dark:text-amber-400 text-xs mt-1">File translation is not yet supported.</p>}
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
                                  <button onClick={() => cameraInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-300/80 dark:hover:bg-slate-600 rounded-lg transition-colors text-slate-800 dark:text-slate-200">
                                      <Icon name="camera" className="w-5 h-5"/>
                                      <span>Scan Text with Camera</span>
                                  </button>
                                  <input type="file" accept="image/*" ref={cameraInputRef} onChange={handleImageChange} className="hidden" />
                                </>
                             )}
                           </div>
                        )}
                        { (inputText || imageFile || audioFile) && (
                             <button onClick={handleClearAll} className="absolute top-3 right-3 text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 transition-colors" aria-label="Clear input">
                                 <Icon name="clear" className="w-4 h-4" />
                             </button>
                         )}
                    </div>
                    
                    <div className="px-2 sm:px-0 mt-4">
                        <ToggleSwitch
                            id="grammar-correction-toggle"
                            label="Auto-correct input"
                            enabled={isCorrectionEnabled}
                            onChange={setIsCorrectionEnabled}
                            className="mb-4"
                        />
                        <button
                            onClick={handleTranslate}
                            disabled={!canTranslate}
                            className="w-full flex items-center justify-center gap-2 px-8 py-3 bg-gradient-to-r from-pink-500 to-fuchsia-600 text-white font-semibold rounded-lg shadow-md hover:from-pink-600 hover:to-fuchsia-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-105 active:scale-100"
                        >
                            {isLoading ? <Icon name="spinner" className="w-5 h-5" /> : <Icon name="translate" className="w-5 h-5" />}
                            <span>{getButtonText()}</span>
                        </button>
                    </div>

                    <div className="mt-4 px-2 sm:px-0">
                        <OutputArea result={translationResult} isLoading={isLoading} targetLang={targetLang} onClear={handleClearOutput} tts={tts} />
                    </div>
                </div>
                <HistoryPanel
                    history={history}
                    languageNameMap={languageNameMap}
                    onDelete={handleDeleteHistoryItem}
                    onClearAll={handleClearAllHistory}
                    onReuse={handleReuseHistoryItem}
                />
            </main>
            <footer className="mt-6 text-center text-xs text-slate-500 dark:text-slate-500">
                <p>© 2025 AI Translator. Developed by Dharma.</p>
            </footer>
        </div>
    );
};

export default App;