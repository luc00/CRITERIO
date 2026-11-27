export type SectionId =
  | 'verifica'
  | 'revisione'
  | 'connettori'
  | 'archivio'
  | 'sistema';

export interface SectionConfig {
  id: SectionId;
  index: string;
  label: string;
  subtitle: string;
  theme: 'light' | 'dark';
  bgStyle: string;
  beamTint: string;
}

export const SECTIONS: SectionConfig[] = [
  {
    id: 'verifica',
    index: '01',
    label: 'VERIFICA',
    subtitle:
      'Console di controllo per esaminare e correggere le risposte di Claude, ChatGPT e Gemini.',
    theme: 'light',
    bgStyle:
      'radial-gradient(ellipse 90% 70% at 50% 25%, #F6F9FC 0%, #E7EFF6 52%, #D7E3EE 100%)',
    beamTint: 'rgba(255, 255, 255, 0.72)',
  },
  {
    id: 'revisione',
    index: '02',
    label: 'REVISIONE',
    subtitle:
      'Motore di verifica critica multi-step e Log di Verifica in tempo reale.',
    theme: 'dark',
    bgStyle:
      'radial-gradient(ellipse 85% 65% at 50% 20%, #153459 0%, #0C213B 55%, #071324 100%)',
    beamTint: 'rgba(147, 197, 253, 0.22)',
  },
  {
    id: 'connettori',
    index: '03',
    label: 'CONNETTORI',
    subtitle:
      'Stato e collegamento diretto ai provider esterni Anthropic, OpenAI e Google.',
    theme: 'light',
    bgStyle:
      'radial-gradient(ellipse 90% 70% at 50% 25%, #F4F7FA 0%, #E3EBF2 55%, #D2DEE9 100%)',
    beamTint: 'rgba(255, 255, 255, 0.68)',
  },
  {
    id: 'archivio',
    index: '04',
    label: 'ARCHIVIO',
    subtitle:
      'Storico completo degli audit eseguiti, degli errori individuati e delle risposte validate.',
    theme: 'dark',
    bgStyle:
      'radial-gradient(ellipse 85% 65% at 50% 20%, #103A5C 0%, #09253D 55%, #051524 100%)',
    beamTint: 'rgba(125, 211, 252, 0.2)',
  },
  {
    id: 'sistema',
    index: '05',
    label: 'SISTEMA',
    subtitle:
      'Architettura autonoma in 3 fasi contro allucinazioni, errori logici e calcoli errati.',
    theme: 'dark',
    bgStyle:
      'radial-gradient(ellipse 85% 65% at 50% 20%, #1D2B4C 0%, #111B33 55%, #090F1E 100%)',
    beamTint: 'rgba(191, 219, 254, 0.2)',
  },
];
