const { createApp } = require('./src/app');
const config = require('./src/configs/env');

const server = createApp(config).listen(config.port, '0.0.0.0', () => {
  console.log(`Vietsage Education API listening on port ${config.port}`);
});

function shutdown(signal) {
  console.log(`Received ${signal}; shutting down`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
