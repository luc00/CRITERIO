import type { SourceAiId } from './pipeline';

export interface ProviderStatus {
  id: Exclude<SourceAiId, 'other'>;
  name: string;
  vendor: string;
  model: string;
  envVar: string;
  connected: boolean;
}

export function getProvidersStatus(): ProviderStatus[] {
  return [
    {
      id: 'claude',
      name: 'Claude',
      vendor: 'Anthropic',
      model: 'claude-3-5-sonnet-latest',
      envVar: 'ANTHROPIC_API_KEY',
      connected: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    },
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      vendor: 'OpenAI',
      model: 'gpt-4o-mini',
      envVar: 'OPENAI_API_KEY',
      connected: Boolean(process.env.OPENAI_API_KEY?.trim()),
    },
    {
      id: 'gemini',
      name: 'Gemini',
      vendor: 'Google',
      model: 'gemini-4-hydrogen',
      envVar: 'GEMINI_API_KEY',
      connected: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
  ];
}

export async function queryOpenAiChatGpt(prompt: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'ChatGPT non è collegato lato server: configura OPENAI_API_KEY nei Secrets oppure incolla direttamente la risposta di ChatGPT nella scheda "Controlla risposta AI".',
    );
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'Rispondi in italiano in modo chiaro e dettagliato.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Errore dal connettore ChatGPT (${response.status}): ${errText || response.statusText}`,
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('ChatGPT ha restituito una risposta vuota.');
  }
  return content;
}

export async function queryAnthropicClaude(prompt: string): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Claude non è collegato lato server: configura ANTHROPIC_API_KEY nei Secrets oppure incolla direttamente la risposta di Claude nella scheda "Controlla risposta AI".',
    );
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-3-5-sonnet-latest',
      max_tokens: 2048,
      system: 'Rispondi in italiano in modo chiaro e dettagliato.',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Errore dal connettore Claude (${response.status}): ${errText || response.statusText}`,
    );
  }

  const data = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const content = data.content
    ?.filter((part) => part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('\n')
    .trim();

  if (!content) {
    throw new Error('Claude ha restituito una risposta vuota.');
  }
  return content;
}
