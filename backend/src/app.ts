import express, { Express, Request, Response } from 'express';
import authRoutes from './routes/auth';
import topicsRoutes from './routes/topics';
import notesRoutes from './routes/notes';
import uploadsRoutes from './routes/uploads';
import mcqsRoutes from './routes/mcqs';
import practiceRoutes from './routes/practice';
import { config } from './config/env';

/** Local dev Expo web + browser tools ship cross-origin fetch (e.g. :8081 → :3000); production apps are normally same-origin. */
const DEV_CROSS_ORIGIN = /^https?:\/\/((localhost)|(127\.0\.0\.1))(:\d+)?$/;

export function createApp(): Express {
  const app = express();

  if (config.server.nodeEnv !== 'production') {
    app.use((req, res, next) => {
      const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;

      const allowDevCrossOrigin = !!(origin && DEV_CROSS_ORIGIN.test(origin));

      if (allowDevCrossOrigin && origin !== undefined) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        const allowHeaders =
          typeof req.headers['access-control-request-headers'] === 'string'
            ? req.headers['access-control-request-headers']
            : 'authorization,content-type,x-requested-with';
        res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.header('Access-Control-Allow-Headers', allowHeaders);
      }

      if (req.method === 'OPTIONS' && allowDevCrossOrigin) {
        res.status(204).end();
        return;
      }
      next();
    });
  }

  app.use(express.json());

  // Health check - no auth required
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/topics', topicsRoutes);
  app.use('/api', notesRoutes);
  app.use('/api/uploads', uploadsRoutes);
  app.use('/api', mcqsRoutes);
  app.use('/api', practiceRoutes);

  return app;
}
