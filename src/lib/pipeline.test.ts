import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeReviewResult,
  parseReviewJson,
  runVerificationPipeline,
  type PipelineEvent,
  type PipelineModelAdapters,
} from './pipeline';

test('parseReviewJson parses valid JSON and strips markdown fences', () => {
  const raw =
    '```json\n{"approvato": false, "errori_trovati": ["Errore di calcolo al passo 2"], "suggerimenti_correzione": "Ricalcola 12 * 14 = 168"}\n```';
  const parsed = parseReviewJson(raw);
  assert.equal(parsed.approvato, false);
  assert.deepEqual(parsed.errori_trovati, ['Errore di calcolo al passo 2']);
  assert.equal(parsed.suggerimenti_correzione, 'Ricalcola 12 * 14 = 168');
});

test('normalizeReviewResult supplies fallback error message if unapproved with empty array', () => {
  const normalized = normalizeReviewResult({
    approvato: false,
    errori_trovati: [],
    suggerimenti_correzione: '',
  });
  assert.equal(normalized.approvato, false);
  assert.equal(normalized.errori_trovati.length, 1);
  assert.ok(normalized.suggerimenti_correzione.length > 0);
});

test('pipeline approves on first attempt in query_and_audit mode', async () => {
  const events: PipelineEvent[] = [];
  let correctCalls = 0;

  const adapters: PipelineModelAdapters = {
    generateDraft: async () => 'Bozza iniziale accurata.',
    reviewDraft: async () => ({
      approvato: true,
      errori_trovati: [],
      suggerimenti_correzione: '',
    }),
    correctDraft: async () => {
      correctCalls += 1;
      return 'Non dovrebbe essere chiamato';
    },
  };

  const result = await runVerificationPipeline(
    { mode: 'query_and_audit', sourceAi: 'gemini', prompt: 'Quanto fa 2+2?' },
    adapters,
    (e) => events.push(e),
  );

  assert.equal(correctCalls, 0);
  assert.equal(result.approved, true);
  assert.equal(result.attemptsUsed, 1);
  assert.equal(result.finalAnswer, 'Bozza iniziale accurata.');
  assert.equal(result.verificationLog.length, 1);

  const completeEvent = events.find((e) => e.type === 'complete');
  assert.ok(completeEvent && completeEvent.type === 'complete');
  assert.equal(completeEvent.message, 'Validato!');
});

test('audit_pasted mode audits pasted ChatGPT answer directly, detects flaw, and self-corrects', async () => {
  const events: PipelineEvent[] = [];
  let generateCalls = 0;
  let reviewCalls = 0;

  const adapters: PipelineModelAdapters = {
    generateDraft: async () => {
      generateCalls += 1;
      return 'Should not be called in audit_pasted mode';
    },
    reviewDraft: async (_prompt, draft, _attempt, sourceAi) => {
      reviewCalls += 1;
      assert.equal(sourceAi, 'chatgpt');
      if (reviewCalls === 1) {
        assert.equal(draft, 'La capitale della Svizzera è Zurigo.');
        return {
          approvato: false,
          errori_trovati: ['Zurigo non è la capitale federale de facto della Svizzera; la città federale è Berna.'],
          suggerimenti_correzione: 'Correggi indicando Berna.',
        };
      }
      assert.match(draft, /Berna/);
      return {
        approvato: true,
        errori_trovati: [],
        suggerimenti_correzione: 'Fatto verificato.',
      };
    },
    correctDraft: async (_prompt, _prev, review, nextAttempt, sourceAi) => {
      assert.equal(sourceAi, 'chatgpt');
      assert.equal(nextAttempt, 2);
      assert.match(review.errori_trovati[0], /Berna/);
      return 'La città federale (capitale de facto) della Svizzera è Berna.';
    },
  };

  const result = await runVerificationPipeline(
    {
      mode: 'audit_pasted',
      sourceAi: 'chatgpt',
      prompt: 'Qual è la capitale della Svizzera?',
      externalResponse: 'La capitale della Svizzera è Zurigo.',
    },
    adapters,
    (e) => events.push(e),
  );

  assert.equal(generateCalls, 0);
  assert.equal(reviewCalls, 2);
  assert.equal(result.approved, true);
  assert.equal(result.attemptsUsed, 2);
  assert.equal(
    result.finalAnswer,
    'La città federale (capitale de facto) della Svizzera è Berna.',
  );
  assert.equal(result.verificationLog[0].correctedInNextStep, true);
  assert.equal(result.verificationLog[1].correctedInNextStep, false);

  const statusMessages = events
    .filter((e): e is Extract<PipelineEvent, { type: 'status' }> => e.type === 'status')
    .map((e) => e.message);
  assert.deepEqual(statusMessages, [
    'Step 1: Acquisizione risposta di ChatGPT...',
    'Step 2: Controllo qualità e verifica errori (ChatGPT)...',
    'Step 3: Errore rilevato nella risposta di ChatGPT, autocorrezione in corso (Tentativo 2/3)...',
    'Step 2: Controllo qualità e verifica errori (ChatGPT)...',
  ]);
});

test('pipeline enforces maximum of 3 total attempts to avoid infinite loops', async () => {
  const events: PipelineEvent[] = [];
  let reviewCalls = 0;
  let correctCalls = 0;

  const adapters: PipelineModelAdapters = {
    generateDraft: async () => 'Bozza 1',
    reviewDraft: async () => {
      reviewCalls += 1;
      return {
        approvato: false,
        errori_trovati: [`Errore rilevato al controllo ${reviewCalls}`],
        suggerimenti_correzione: 'Migliora precisione.',
      };
    },
    correctDraft: async (_p, _prev, _rev, nextAttempt) => {
      correctCalls += 1;
      return `Bozza corretta ${nextAttempt}`;
    },
  };

  const result = await runVerificationPipeline(
    { mode: 'query_and_audit', sourceAi: 'claude', prompt: 'Domanda complessa' },
    adapters,
    (e) => events.push(e),
  );

  assert.equal(reviewCalls, 3);
  assert.equal(correctCalls, 2);
  assert.equal(result.approved, false);
  assert.equal(result.attemptsUsed, 3);
  assert.equal(result.finalAnswer, 'Bozza corretta 3');
});

test('pipeline rejects empty externalResponse in audit_pasted mode', async () => {
  const adapters: PipelineModelAdapters = {
    generateDraft: async () => '',
    reviewDraft: async () => ({ approvato: true, errori_trovati: [], suggerimenti_correzione: '' }),
    correctDraft: async () => '',
  };

  await assert.rejects(
    () =>
      runVerificationPipeline(
        { mode: 'audit_pasted', sourceAi: 'claude', prompt: 'Domanda', externalResponse: '   ' },
        adapters,
        () => {},
      ),
    /Incolla la risposta di Claude/,
  );
});
