
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.PORT ?? 3001);

  const host = process.env.HOST ?? '127.0.0.1';
  await app.listen(port, host);

  console.log(`ALIMENTA API disponible en http://localhost:${port}`);
}

void bootstrap();
