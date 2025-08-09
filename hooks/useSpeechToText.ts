import { useState, useRef, useCallback } from 'react';

interface UseSpeechToTextOptions {
  onRecordingComplete: (blob: Blob) => void;
}

export const useSpeechToText = ({ onRecordingComplete }: UseSpeechToTextOptions) => {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const stopListening = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const startListening = useCallback(async () => {
    setError(null);
    if (isListening) {
      stopListening();
      return;
    }
    
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError("Media Devices API not supported in this browser.");
        return;
    }
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        if (audioBlob.size > 0) {
            onRecordingComplete(audioBlob);
        } else {
            setError("Recording was empty. Please try again.");
        }
        stream.getTracks().forEach(track => track.stop());
        setIsListening(false);
      };

      recorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        setError('An error occurred during recording.');
        setIsListening(false);
        stream.getTracks().forEach(track => track.stop());
      };
      
      recorder.start();
      setIsListening(true);
    } catch (err) {
      console.error("Could not start recording", err);
      if (err instanceof Error && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
          setError("Microphone access denied.");
      } else {
          setError("Could not access microphone.");
      }
    }
  }, [isListening, onRecordingComplete, stopListening]);

  return {
    isListening,
    startListening,
    stopListening,
    error,
    hasRecognitionSupport: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
  };
};
