import app from './app.js';
import env from './config/env.js';
import prisma from './lib/prisma.js';

async function start() {
  try {
    await prisma.$connect();
    console.log('[startup] database connected');
  } catch (err) {
    console.error('[startup] could not connect to database:', err.message);
    process.exitCode = 1;
    return;
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[startup] API listening on http://localhost:${env.PORT}`);
    console.log(`[startup] CORS allowed origin(s): ${env.FRONTEND_URL}`);
  });

  const shutdown = async (signal) => {
    console.log(`[shutdown] ${signal} received, closing...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
