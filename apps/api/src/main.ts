import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  const logger = configureApp(app);

  const port = Number(process.env.PORT || 4000);
  await app.listen(port);
  logger.log(
    `Top One Properties API listening on http://localhost:${port}/api/v1 (Swagger: /api/docs)`,
    'Bootstrap',
  );
}

bootstrap();
