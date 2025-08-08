import { useState, useRef, useEffect, useCallback } from 'react';

// These type definitions are for the Web Speech API, which is not yet a standard
// and may not be included in default TypeScript DOM library files.
interface SpeechRecognitionEvent extends Event {
    readonly resultIndex: number;
    readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
    readonly length: number;
    item(index: number): SpeechRecognitionResult;
    [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
    readonly isFinal: boolean;
    readonly length: number;
    item(index: number): SpeechRecognitionAlternative;
    [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
    readonly transcript: string;
    readonly confidence: number;
}

interface SpeechRecognitionErrorEvent extends Event {
    readonly error: string;
    readonly message: string;
}

interface SpeechRecognitionStatic {
    new(): SpeechRecognition;
}

interface SpeechRecognition extends EventTarget {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    start(): void;
    stop(): void;
    abort(): void;
    onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null;
    onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => any) | null;
    onend: ((this: SpeechRecognition, ev: Event) => any) | null;
}

declare global {
    interface Window {
        SpeechRecognition: SpeechRecognitionStatic;
        webkitSpeechRecognition: SpeechRecognitionStatic;
    }
}

// Polyfill for browsers that might name it differently
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

interface UseSpeechToTextOptions {
    onTranscript: (text: string) => void;
}

export const useSpeechToText = ({ onTranscript }: UseSpeechToTextOptions) => {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [error, setError] = useState<string | null>(null);
    const recognitionRef = useRef<SpeechRecognition | null>(null);
    const finalTranscriptRef = useRef<string>('');

    useEffect(() => {
        if (!SpeechRecognition) {
            console.warn("Speech Recognition API is not supported in this browser.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event: SpeechRecognitionEvent) => {
            let interimTranscript = '';
            let newlyFinalized = '';

            for (let i = event.resultIndex; i < event.results.length; ++i) {
                const transcriptPiece = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    newlyFinalized += transcriptPiece;
                } else {
                    interimTranscript += transcriptPiece;
                }
            }

            if (newlyFinalized) {
                finalTranscriptRef.current += newlyFinalized;
                onTranscript(newlyFinalized.trim());
            }
            
            setTranscript(finalTranscriptRef.current + interimTranscript);
        };

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
            console.error('Speech recognition error:', event.error);
            setError(event.error);
            setIsListening(false);
        };

        recognition.onend = () => {
            setIsListening(false);
        };

        recognitionRef.current = recognition;
        
        return () => {
          if (recognitionRef.current) {
            recognitionRef.current.abort();
          }
        }

    }, [onTranscript]);
    
    const startListening = useCallback((lang?: string) => {
        if (recognitionRef.current && !isListening) {
            finalTranscriptRef.current = '';
            setTranscript('');
            setError(null);
            
            if (lang && lang !== 'auto') {
                recognitionRef.current.lang = lang;
            } else {
                recognitionRef.current.lang = ''; // Use browser default for 'auto' or undefined
            }

            try {
              recognitionRef.current.start();
              setIsListening(true);
            } catch (err) {
              console.error("Error starting speech recognition:", err);
              setError('start-failed');
            }
        }
    }, [isListening]);

    const stopListening = useCallback(() => {
        if (recognitionRef.current && isListening) {
            recognitionRef.current.stop();
        }
    }, [isListening]);

    return {
        isListening,
        transcript,
        startListening,
        stopListening,
        error,
        hasRecognitionSupport: !!SpeechRecognition,
    };
};