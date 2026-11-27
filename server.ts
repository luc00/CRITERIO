import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getProvidersStatus } from './src/lib/externalProviders';
import { createGeminiAdapters, formatGeminiError } from './src/lib/geminiServer';
import {
  runVerificationPipeline,
  type AuditMode,
  type PipelineEvent,
  type SourceAiId,
} from './src/lib/pipeline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const VALID_MODES = new Set<AuditMode>(['audit_pasted', 'query_and_audit']);
const VALID_SOURCES = new Set<SourceAiId>(['claude', 'chatgpt', 'gemini', 'other']);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/providers', (_req: Request, res: Response) => {
    res.json({ providers: getProvidersStatus() });
  });

  app.post('/api/verify', async (req: Request, res: Response) => {
    const mode: AuditMode = VALID_MODES.has(req.body?.mode)
      ? req.body.mode
      : 'query_and_audit';
    const sourceAi: SourceAiId = VALID_SOURCES.has(req.body?.sourceAi)
      ? req.body.sourceAi
      : 'gemini';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const externalResponse =
      typeof req.body?.externalResponse === 'string'
        ? req.body.externalResponse.trim()
        : '';

    if (mode === 'query_and_audit' && !prompt) {
      res.status(400).json({ error: 'Inserisci la richiesta da inviare al modello collegato.' });
      return;
    }

    if (mode === 'audit_pasted' && !externalResponse) {
      res.status(400).json({ error: 'Incolla la risposta dell’AI esterna da verificare.' });
      return;
    }

    if (prompt.length > 12000 || externalResponse.length > 24000) {
      res.status(400).json({ error: 'Il testo inserito supera il limite massimo consentito.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const controller = new AbortController();
    let streamClosed = false;

    res.on('close', () => {
      if (!res.writableFinished) {
        streamClosed = true;
        controller.abort();
      }
    });

    const keepAliveTimer = setInterval(() => {
      if (!streamClosed && !res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 10000);

    const sendEvent = (event: PipelineEvent) => {
      if (streamClosed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      const adapters = createGeminiAdapters();
      await runVerificationPipeline(
        {
          mode,
          sourceAi,
          prompt,
          externalResponse,
        },
        adapters,
        sendEvent,
        {
          maxAttempts: 3,
          signal: controller.signal,
        },
      );
    } catch (error) {
      if (!controller.signal.aborted && !streamClosed) {
        const formatted = formatGeminiError(error);
        sendEvent({
          type: 'error',
          message: formatted.message,
          code: formatted.code,
        });
      }
    } finally {
      clearInterval(keepAliveTimer);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
