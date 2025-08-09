import { GoogleGenAI, Type, GenerateContentResponse, Part } from "@google/genai";
import { Language, TranslationResult, LanguageDetectionResult } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- START: NEW TTS SERVICE ---
// Map of BCP-47 language codes to StreamElements voice names.
export const languageToVoiceMap: { [key: string]: string } = {
  'ar-SA': 'Zeina',       // Arabic
  'zh-CN': 'Zhiyu',       // Chinese (Mandarin)
  'da-DK': 'Naja',        // Danish
  'nl-NL': 'Lotte',       // Dutch
  'en-US': 'Salli',       // English, US
  'en-AU': 'Nicole',      // English, Australian
  'en-GB': 'Brian',       // English, UK
  'en-IN': 'Raveena',     // English, Indian
  'fr-FR': 'Celine',      // French
  'de-DE': 'Hans',        // German
  'hi-IN': 'Aditi',       // Hindi
  'is-IS': 'Karl',        // Icelandic
  'it-IT': 'Carla',       // Italian
  'ja-JP': 'Mizuki',      // Japanese
  'ko-KR': 'Seoyeon',     // Korean
  'nb-NO': 'Liv',         // Norwegian
  'pl-PL': 'Ewa',         // Polish
  'pt-BR': 'Vitoria',     // Portuguese, Brazilian
  'pt-PT': 'Ines',        // Portuguese, European
  'ro-RO': 'Carmen',      // Romanian
  'ru-RU': 'Maxim',       // Russian
  'es-ES': 'Conchita',    // Spanish, European
  'es-US': 'Penelope',    // Spanish, US
  'sv-SE': 'Astrid',      // Swedish
  'tr-TR': 'Filiz',       // Turkish
  'cy-GB': 'Gwyneth',     // Welsh
};

/**
 * Checks if a given language code is supported for audio generation.
 */
export const isAudioSupportedForLang = (langCode: string): boolean => {
  return langCode in languageToVoiceMap;
};

/**
 * Generates audio from text using the StreamElements TTS API.
 * @param text The text to synthesize.
 * @param voice The voice name to use for synthesis.
 * @returns A promise that resolves to an audio Blob.
 */
export const generateAudioFromText = async (text: string, voice: string): Promise<Blob> => {
  if (!text || !voice) {
    throw new Error("Text and voice must be provided.");
  }
  const url = `https://api.streamelements.com/kappa/v2/speech?voice=${voice}&text=${encodeURIComponent(text)}`;
  const response = await fetch(url);

  if (!response.ok) {
    const errorBody = await response.text();
    console.error("TTS API Error:", errorBody);
    throw new Error(`Failed to generate audio. Status: ${response.status}`);
  }

  return response.blob();
};
// --- END: NEW TTS SERVICE ---


const getErrorResult = (error: unknown): TranslationResult => {
    let message = "An unknown error occurred during translation.";
    if (error instanceof Error) {
        message = `Error: ${error.message}`;
    }
    return { translation: message, latinScript: '' };
};

const blobToGenerativePart = async (blob: Blob): Promise<Part> => {
   const base64EncodedDataPromise = new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(blob);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: blob.type },
  };
}

const fileToGenerativePart = (file: File): Promise<Part> => {
    return blobToGenerativePart(file);
}


export const transcribeAudioBlob = async (blob: Blob): Promise<string> => {
  const model = 'gemini-2.5-flash';
  const audioPart = await blobToGenerativePart(blob);
  const prompt = "Transcribe this audio accurately. The audio may contain transliterated language like Hinglish or Tanglish. Return only the raw transcribed text, without any additional comments, formatting, or explanations.";

  try {
    const response = await ai.models.generateContent({
      model,
      contents: { parts: [audioPart, {text: prompt}] },
    });
    return response.text.trim();
  } catch (error) {
    console.error("Error transcribing audio blob:", error);
    if (error instanceof Error) {
        throw error;
    }
    throw new Error("An unknown error occurred while transcribing the live audio.");
  }
};


export const transcribeAudio = async (file: File): Promise<string> => {
  const model = 'gemini-2.5-flash';
  const audioPart = await fileToGenerativePart(file);
  const prompt = "Transcribe the speech from this audio file. Return only the raw transcribed text, without any additional comments, formatting, or explanations.";
  
  try {
    const response = await ai.models.generateContent({
      model,
      contents: { parts: [audioPart, {text: prompt}] },
    });
    return response.text.trim();
  } catch (error) {
    console.error("Error transcribing audio:", error);
    if (error instanceof Error) {
        throw error;
    }
    throw new Error("An unknown error occurred while transcribing the audio file.");
  }
};


export const extractTextFromImage = async (file: File): Promise<string> => {
  const model = 'gemini-2.5-flash';
  const imagePart = await fileToGenerativePart(file);
  const prompt = "Extract all text from this image. Return only the raw extracted text, without any additional comments, formatting, or explanations.";
  
  try {
    const response = await ai.models.generateContent({
      model,
      contents: { parts: [imagePart, {text: prompt}] },
    });
    return response.text.trim();
  } catch (error) {
    console.error("Error extracting text from image:", error);
    if (error instanceof Error) {
        throw error;
    }
    throw new Error("An unknown error occurred while extracting text from the image.");
  }
};

export const detectLanguage = async (text: string): Promise<LanguageDetectionResult | null> => {
  if (!text || text.trim().length < 5) { // Don't run for very short text
    return null;
  }
  
  const model = 'gemini-2.5-flash';
  const prompt = `Analyze the following text. Your primary goal is to accurately identify the language, especially distinguishing between similar transliterated Indian languages.
1. Identify the base language (e.g., Hindi, Telugu, Tamil).
2. Determine if it's written in a Latin script (romanized), creating a colloquial version like "Hinglish" (Hindi), "Tenglish" (Telugu), or "Tanglish" (Tamil).
Provide the response in the specified JSON format. Be very precise in your analysis. Text: "${text}"`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: { parts: [{ text: prompt }] },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            languageCode: {
              type: Type.STRING,
              description: 'The ISO 639-1 code for the detected base language. For "Tenglish" this should be "te", for "Tanglish" this should be "ta".'
            },
            languageName: {
                type: Type.STRING,
                description: 'The English name of the detected base language. e.g., "Telugu" for "te".'
            },
            isTransliterated: {
                type: Type.BOOLEAN,
                description: 'True if the text is a romanized or transliterated version of a language (e.g., Hinglish).'
            },
            colloquialName: {
                type: Type.STRING,
                description: 'The common name for the transliterated language, if applicable (e.g., "Hinglish", "Tenglish", "Tanglish"). Should be null if not transliterated.'
            }
          },
          required: ["languageCode", "languageName", "isTransliterated"]
        }
      }
    });

    const jsonText = response.text.trim();
    if (!jsonText) return null;
    
    const result = JSON.parse(jsonText);
    
    return result as LanguageDetectionResult;

  } catch (error) {
    console.error("Error detecting language:", error);
    return null;
  }
};


export const getTranslation = async (
  sourceText: string,
  sourceLang: Language,
  targetLang: Language
): Promise<TranslationResult> => {

  if (!sourceText) {
    return { translation: '', latinScript: '' };
  }

  const model = 'gemini-2.5-flash';
  
  const systemInstruction = `You are an expert multilingual translator and language assistant. Your task is to process user input, which may be grammatically incorrect or from a flawed speech-to-text system, and provide a high-quality translation.

You must perform the following steps in order:
1.  **Correct the Input**: First, analyze the user's input text for any grammatical errors, spelling mistakes, or awkward phrasing. Correct it to be a clean, coherent sentence. It is crucial to preserve the original intent and any mixed-language nature (like "Hinglish" or "Tanglish").
2.  **Translate**: Translate the *corrected* text accurately into the specified target language.
3.  **Transliterate**: Provide a phonetic, plain-ASCII transliteration of the *translated* text in the Latin alphabet.

Your final output MUST be a JSON object with two keys:
- \`translation\`: The final, accurate translation in the target language's native script.
- \`latinScript\`: The Latin script transliteration of the translation.

Example: If the input is "mai ghar ja rha hu" (from Hinglish), and the target language is Spanish, the process would be:
- Corrected Input: "Main ghar ja raha hoon."
- Translated (Spanish): "Me voy a casa."
- Transliterated (Latin): "Me voy a casa."
- Final JSON Output: { "translation": "Me voy a casa.", "latinScript": "Me voy a casa." }
`;
  
  const config = {
    responseMimeType: "application/json",
    responseSchema: {
        type: Type.OBJECT,
        properties: {
            translation: {
                type: Type.STRING,
                description: 'The translated text.'
            },
            latinScript: {
                type: Type.STRING,
                description: `A phonetic transliteration of the translated text in the Latin alphabet. It should only contain letters, numbers, and basic punctuation, with no special characters or diacritics.`
            }
        },
        required: ["translation", "latinScript"]
    },
    systemInstruction,
  };

  const fromLanguage = sourceLang.code === 'auto' ? 'the detected language' : sourceLang.name;
  const prompt = `Please process the following text. The source language is ${fromLanguage} and the target language is ${targetLang.name}. Text: "${sourceText}"`;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: { parts: [{ text: prompt }] },
      config
    });
    
    const jsonText = response.text.trim();
    const result = JSON.parse(jsonText);
    
    return {
        translation: result.translation || '',
        latinScript: result.latinScript || ''
    };

  } catch (error) {
    console.error("Error translating:", error);
    return getErrorResult(error);
  }
};