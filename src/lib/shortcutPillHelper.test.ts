import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyAuditOutcome,
  formatPillErrorMessage,
} from './shortcutPillHelper';
import type { VerificationLogEntry } from './pipeline';

function makeEntry(
  approvato: boolean,
  errori_trovati: string[],
  suggerimenti_correzione: string,
): VerificationLogEntry {
  return {
    attempt: 1,
    maxAttempts: 3,
    stage: 'initial',
    timestamp: '2026-11-27T12:00:00.000Z',
    correctedInNextStep: !approvato,
    review: {
      approvato,
      errori_trovati,
      suggerimenti_correzione,
    },
  };
}

test('classifyAuditOutcome returns Affidabile when initial review approves with zero errors', () => {
  const result = classifyAuditOutcome(
    [makeEntry(true, [], 'Nessun errore rilevato.')],
    true,
    'Testo valido',
  );
  assert.equal(result.verdict, 'Affidabile');
  assert.equal(result.reasons.length, 0);
  assert.equal(result.correctedText, undefined);
});

test('classifyAuditOutcome returns Dubbio for a single minor ambiguity resolved by correction', () => {
  const result = classifyAuditOutcome(
    [
      makeEntry(
        false,
        ['Manca la precisazione sull’anno di riferimento del dato.'],
        'Specifica l’anno del dato citato.',
      ),
    ],
    true,
    'Versione chiarita con anno.',
  );
  assert.equal(result.verdict, 'Dubbio');
  assert.equal(result.reasons.length, 1);
  assert.equal(result.correctedText, 'Versione chiarita con anno.');
});

test('classifyAuditOutcome returns Rischio Allucinazione when severe flaws or multiple errors are caught', () => {
  const result = classifyAuditOutcome(
    [
      makeEntry(
        false,
        [
          'Errore di calcolo: la media armonica è 80 km/h, non 90 km/h.',
          'Contraddizione interna tra distanza e tempo.',
        ],
        'Correggi il calcolo usando distanza totale diviso tempo totale.',
      ),
    ],
    true,
    'La velocità media corretta è 80 km/h.',
  );
  assert.equal(result.verdict, 'Rischio Allucinazione');
  assert.equal(result.reasons.length, 2);
  assert.equal(result.correctedText, 'La velocità media corretta è 80 km/h.');
});

test('formatPillErrorMessage formats raw 503 JSON errors into clean Italian text', () => {
  const msg = formatPillErrorMessage(
    '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}',
  );
  assert.match(msg, /temporaneamente sovraccarico/i);
});
