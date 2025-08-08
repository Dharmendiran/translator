import { useState, useEffect, useCallback } from 'react';

export const useTTS = () => {
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

    useEffect(() => {
        const getVoicesAndSetState = () => {
            const voiceList = window.speechSynthesis.getVoices();
            if (voiceList.length > 0) {
                setVoices(voiceList);
                return true; // Voices found
            }
            return false; // Voices not found yet
        };

        // Use onvoiceschanged event, the standard way
        window.speechSynthesis.onvoiceschanged = getVoicesAndSetState;

        // Attempt to get voices immediately.
        if (getVoicesAndSetState()) {
            return; // Success, no need for polling
        }

        // Fallback polling for browsers that are slow or don't fire the event reliably.
        const intervalId = setInterval(() => {
            if (getVoicesAndSetState()) {
                clearInterval(intervalId); // Stop polling once we have voices
            }
        }, 100);

        return () => {
            clearInterval(intervalId);
            window.speechSynthesis.onvoiceschanged = null; // Clean up the event handler
            if (window.speechSynthesis.speaking) {
                window.speechSynthesis.cancel();
            }
        };
    }, []);

    const isLangSupported = useCallback((langCode: string): boolean => {
        if (!voices.length || !langCode) return false;
        const langPrefix = langCode.split('-')[0].toLowerCase();
        return voices.some(voice => 
            voice.lang.toLowerCase() === langCode.toLowerCase() || 
            voice.lang.toLowerCase().startsWith(langPrefix)
        );
    }, [voices]);

    const speak = (text: string, langCode: string) => {
        if (isSpeaking) {
            window.speechSynthesis.cancel();
            setIsSpeaking(false);
            return;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = langCode;

        const langPrefix = langCode.split('-')[0].toLowerCase();
        const bestVoice = voices.find(voice => voice.lang.toLowerCase() === langCode.toLowerCase()) || 
                          voices.find(voice => voice.lang.toLowerCase().startsWith(langPrefix));
        
        if (bestVoice) {
            utterance.voice = bestVoice;
        } else if (voices.length > 0) { // Only warn if voices are loaded
            console.warn(`No voice found for language: ${langCode}. Using browser default.`);
        }

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = (e) => {
            console.error("SpeechSynthesis Error", e);
            setIsSpeaking(false);
        };

        window.speechSynthesis.speak(utterance);
    };

    const cancel = () => {
        if (isSpeaking) {
            window.speechSynthesis.cancel();
            setIsSpeaking(false);
        }
    };

    return { isSpeaking, speak, cancel, isLangSupported };
};
