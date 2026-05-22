import { createApp } from './app';
import { config } from './config/env';
import { connectDatabase, disconnectDatabase } from './db/client';

async function main() {
  await connectDatabase();

  const app = createApp();

  const server = app.listen(config.server.port, '0.0.0.0', () => {
    console.error(
      `Server running on http://0.0.0.0:${config.server.port} (reachable on LAN for physical devices)`
    );
  });

  const shutdown = async () => {
    console.error('Shutting down gracefully...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
