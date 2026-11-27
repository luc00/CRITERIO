import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { queryAnthropicClaude, queryOpenAiChatGpt } from './externalProviders';
import {
  parseReviewJson,
  SOURCE_AI_LABELS,
  type PipelineModelAdapters,
  type ReviewResult,
  type SourceAiId,
} from './pipeline';

const MODEL_NAME = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY non configurata. Verifica la chiave nelle impostazioni Secrets dell’ambiente.',
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const isNonRetryable =
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED') ||
        message.includes('non è collegato lato server') ||
        message.includes('400') ||
        message.includes('403') ||
        message.includes('404');
      if (isNonRetryable || attempt === maxRetries) {
        break;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

export function formatGeminiError(error: unknown): { message: string; code?: string } {
  const raw = error instanceof Error ? error.message : String(error);

  if (raw === 'PIPELINE_ABORTED') {
    return { message: 'Elaborazione interrotta dall’utente.', code: 'ABORTED' };
  }
  if (raw.includes('GEMINI_API_KEY non configurata')) {
    return { message: raw, code: 'MISSING_KEY' };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      message:
        'Chiave API Gemini non valida o autorizzazione negata. Controlla la configurazione in Settings > Secrets.',
      code: 'AUTH_ERROR',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      message:
        'Limite di richieste raggiunto per il modello AI. Attendi qualche istante e riprova.',
      code: 'RATE_LIMIT',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      message: `Modello ${MODEL_NAME} non disponibile o non trovato.`,
      code: 'MODEL_NOT_FOUND',
    };
  }

  return {
    message: raw || 'Si è verificato un errore imprevisto durante l’elaborazione.',
    code: 'INTERNAL_ERROR',
  };
}

export function createGeminiAdapters(): PipelineModelAdapters {
  const ai = createGeminiClient();

  return {
    async generateDraft(prompt: string, sourceAi: SourceAiId): Promise<string> {
      if (sourceAi === 'chatgpt') {
        return queryOpenAiChatGpt(prompt);
      }
      if (sourceAi === 'claude') {
        return queryAnthropicClaude(prompt);
      }
      if (sourceAi === 'other') {
        throw new Error(
          'Per un modello generico non collegato usa la scheda "Controlla risposta AI" e incolla il testo da verificare.',
        );
      }

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: [
            'Richiesta dell’utente:',
            prompt,
            '',
            'Pianifica i passaggi logici necessari e produci una risposta dettagliata in italiano.',
          ].join('\n'),
          config: {
            systemInstruction: [
              'Sei il modello collegato (Gemini) sottoposto ad audit.',
              'Rispondi alla richiesta dell’utente in italiano chiaro e strutturato.',
              'Non usare sintassi LaTeX grezza ($ o $$) per le formule: usa notazione leggibile in testo o Unicode.',
            ].join('\n'),
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          },
        }),
      );

      const text = response.text?.trim();
      if (!text) {
        throw new Error('Il modello collegato non ha restituito alcun contenuto nella Fase 1.');
      }
      return text;
    },

    async reviewDraft(
      prompt: string,
      draft: string,
      attempt: number,
      sourceAi: SourceAiId,
    ): Promise<ReviewResult> {
      const sourceLabel = SOURCE_AI_LABELS[sourceAi];

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: [
            `AI esaminata: ${sourceLabel}`,
            `Tentativo di verifica numero: ${attempt}`,
            '',
            '--- CONTESTO / DOMANDA ORIGINALE ---',
            prompt,
            '',
            `--- RISPOSTA GENERATA DA ${sourceLabel.toUpperCase()} DA VERIFICARE ---`,
            draft,
          ].join('\n'),
          config: {
            systemInstruction: [
              `Sei l’Agente Revisore critico incaricato di controllare la qualità e l’accuratezza delle risposte prodotte da altre AI (in questo caso: ${sourceLabel}).`,
              'Il tuo unico scopo è scovare errori prima che l’utente si fidi di una risposta sbagliata.',
              'Analizza rigorosamente il testo ricevuto verificando:',
              '1. Allucinazioni o fatti inventati (date, nomi, leggi, API inesistenti, citazioni inventate).',
              '2. Errori logici, deduzioni fallaci o contraddizioni interne.',
              '3. Errori di calcolo matematico, percentuali, conversioni o unità di misura (verifica ogni singolo conto).',
              '4. Bug di codice, API deprecate o passaggi incompleti rispetto alla domanda originale.',
              '',
              'Regole di giudizio:',
              '- Restituisci "approvato": false se trovi anche un solo errore sostanziale, calcolo errato, contraddizione, allucinazione o omissione importante.',
              '- Restituisci "approvato": true SOLO se la risposta esaminata è accurata, completa, coerente e priva di errori.',
              '- Non bocciare per pure preferenze stilistiche minori se contenuto, calcoli e logica sono corretti.',
              '- Scrivi sempre in italiano e indica con precisione quali errori hai trovato nella risposta dell’AI esaminata.',
            ].join('\n'),
            thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                approvato: {
                  type: Type.BOOLEAN,
                  description:
                    'true solo se la risposta dell’AI esaminata è priva di allucinazioni, errori logici, calcoli errati o omissioni gravi; false altrimenti.',
                },
                errori_trovati: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    'Elenco puntuale e specifico degli errori individuati nella risposta dell’AI esaminata (array vuoto se approvato è true).',
                },
                suggerimenti_correzione: {
                  type: Type.STRING,
                  description:
                    'Istruzioni operative chiare per correggere gli errori trovati o conferma della validazione.',
                },
              },
              required: ['approvato', 'errori_trovati', 'suggerimenti_correzione'],
            },
          },
        }),
      );

      const raw = response.text?.trim() ?? '';
      return parseReviewJson(raw);
    },

    async correctDraft(
      prompt: string,
      previousDraft: string,
      review: ReviewResult,
      nextAttempt: number,
      sourceAi: SourceAiId,
    ): Promise<string> {
      const sourceLabel = SOURCE_AI_LABELS[sourceAi];

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: [
            `AI di origine: ${sourceLabel}`,
            `Tentativo di autocorrezione: ${nextAttempt}`,
            '',
            '--- CONTESTO / DOMANDA ORIGINALE ---',
            prompt,
            '',
            `--- RISPOSTA DI ${sourceLabel.toUpperCase()} CON ERRORI ---`,
            previousDraft,
            '',
            '--- ERRORI SEGNALATI DAL REVISORE ---',
            ...review.errori_trovati.map((err, i) => `${i + 1}. ${err}`),
            '',
            '--- SUGGERIMENTI DI CORREZIONE ---',
            review.suggerimenti_correzione,
            '',
            'Riscrivi la risposta definitiva corretta in italiano risolvendo tutti gli errori segnalati.',
          ].join('\n'),
          config: {
            systemInstruction: [
              'Sei l’Agente Correttore di un sistema di audit multi-AI.',
              `Hai ricevuto una risposta prodotta da ${sourceLabel} in cui il Revisore critico ha trovato errori.`,
              'Produci una versione definitiva pulita, accurata e autosufficiente per l’utente finale, correggendo rigorosamente ogni errore e verificando ogni calcolo.',
              'Non usare sintassi LaTeX grezza ($ o $$) per le formule: usa notazione leggibile in testo/Unicode e Markdown pulito.',
              'Non scrivere preamboli meta come "Ecco la versione corretta": fornisci direttamente la risposta validata in italiano.',
            ].join('\n'),
            thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          },
        }),
      );

      const text = response.text?.trim();
      if (!text) {
        throw new Error('L’agente Correttore non ha restituito alcun contenuto durante l’autocorrezione.');
      }
      return text;
    },
  };
}
