const { NestFactory } = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const { ExpressAdapter } = require('@nestjs/platform-express');
const express = require('express');
const { AppModule } = require('../dist/src/app.module');
const { AllExceptionsFilter } = require('../dist/src/common/filters/http-exception.filter');

const server = express();
let cachedApp;

async function bootstrap() {
  if (cachedApp) return cachedApp;

  const app = await NestFactory.create(AppModule, new ExpressAdapter(server), {
    logger: ['error', 'warn'],
  });
  app.enableCors();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ transform: true, whitelist: true }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();

  cachedApp = server;
  return server;
}

module.exports = async (req, res) => {
  // Health check outside NestJS prefix
  if (req.url === '/health') {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ status: 'ok', timestamp: Date.now() }));
  }

  const app = await bootstrap();
  app(req, res);
};
