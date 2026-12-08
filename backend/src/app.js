import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './config/env.js';
import prisma from './lib/prisma.js';
import authRoutes from './modules/auth.routes.js';
import platformRoutes from './modules/platform.routes.js';
import schoolRoutes from './modules/school.routes.js';
import { errorHandler, notFound } from './middleware/error.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet());

const allowedOrigins = env.FRONTEND_URL.split(',').map((s) => s.trim()).filter(Boolean);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
  }),
);

app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) => {
  res.json({ name: 'school-saas-api', status: 'ok', docs: '/api/v1/health' });
});

app.get(['/health', '/api/v1/health'], async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'up', time: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'degraded', database: 'down', error: err.message });
  }
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/platform', platformRoutes);
app.use('/api/v1/school', schoolRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
