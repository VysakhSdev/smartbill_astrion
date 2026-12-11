import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './server/config/env.ts';
import { initDatabase } from './server/config/database.ts';
import { seedDemoDataIfEmpty } from './server/services/repository.ts';
import apiRouter from './server/routes/api.ts';
import { errorHandler } from './server/middlewares/errorHandler.ts';

async function bootstrap() {
  await initDatabase();
  await seedDemoDataIfEmpty();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (env.CORS_ORIGINS.length === 0 || env.CORS_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        // Always allow localhost & AI Studio preview host
        if (origin.includes('localhost') || origin.includes('127.0.0.1') || origin.endsWith('.run.app')) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api/v1', apiRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'API route not found' });
  });

  app.use(errorHandler);

  const isProduction =
    env.NODE_ENV === 'production' ||
    Boolean(process.env.K_SERVICE) ||
    process.env.npm_lifecycle_event === 'start';

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Production build not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number.isFinite(env.PORT) && env.PORT > 0 ? env.PORT : 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`[SmartBill Server] Listening on http://0.0.0.0:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[SmartBill Fatal] Failed to start server:', err);
  process.exit(1);
});
