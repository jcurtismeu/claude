import { createServer } from './api/server';

const PORT = parseInt(process.env['PORT'] || '3000', 10);
const HOST = process.env['HOST'] || '0.0.0.0';

const server = createServer();

server.listen(PORT, HOST, () => {
  console.log(`Social Metrics API running at http://${HOST}:${PORT}`);
  console.log(`Try: curl "http://localhost:${PORT}/api/metrics?url=https://www.youtube.com/watch?v=dQw4w9WgXcQ"`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down...');
  server.close(() => process.exit(0));
});

process.on('SIGINT', () => {
  console.log('Shutting down...');
  server.close(() => process.exit(0));
});
