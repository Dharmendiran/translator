import { GoogleGenAI, Type, GenerateContentResponse, Part } from "@google/genai";
import { Language, TranslationResult, LanguageDetectionResult } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const getErrorResult = (error: unknown): TranslationResult => {
    let message = "An unknown error occurred during translation.";
    if (error instanceof Error) {
        message = `Error: ${error.message}`;
    }
    return { translation: message, latinScript: '' };
};

const fileToGenerativePart = async (file: File): Promise<Part> => {
   const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
}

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

export const correctGrammar = async (text: string): Promise<string> => {
  if (!text || text.trim() === '') {
    return text;
  }
  
  const model = 'gemini-2.5-flash';
  const prompt = `You are an expert linguist. Your task is to correct any grammatical errors, spelling mistakes, and typos in the following text, including adding appropriate punctuation (like commas and question marks) to make the sentence complete. Preserve the original language and meaning. Only return the corrected text. If the text is already perfect, return it unchanged. Do not add any commentary, notes, or explanations. Text to correct:\n\n"${text}"`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: { parts: [{ text: prompt }] },
    });
    
    const correctedText = response.text.trim();

    // Sometimes the model might still wrap the output in quotes, so we remove them.
    if (correctedText.startsWith('"') && correctedText.endsWith('"')) {
      return correctedText.substring(1, correctedText.length - 1);
    }
    
    return correctedText;
  } catch (error) {
    console.error("Error correcting grammar:", error);
    // If correction fails, return the original text to not block translation.
    return text;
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
    }
  };

  let prompt: string;
  const parts: Part[] = [];

  if (sourceLang.code === 'auto') {
    prompt = `Detect the language of the following text. Then, translate it to ${targetLang.name}. Also, provide a transliteration of the *translated* text in the Latin script. Text: "${sourceText}"`;
  } else {
    prompt = `Translate the following text from ${sourceLang.name} to ${targetLang.name}. Also, provide a transliteration of the *translated* text in the Latin script. Text: "${sourceText}"`;
  }
  parts.push({text: prompt});

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: { parts: parts },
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