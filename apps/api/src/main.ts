import 'reflect-metadata';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { parseCorsOrigins } from './config/environment';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  const trustedProxyHops = config.get<number>('TRUSTED_PROXY_HOPS', 0);
  if (trustedProxyHops > 0) {
    const expressSettings = app.getHttpAdapter().getInstance() as unknown as {
      set: (setting: 'trust proxy', value: number) => void;
    };
    expressSettings.set('trust proxy', trustedProxyHops);
  }
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      forbidNonWhitelisted: true,
      transform: true,
      whitelist: true,
    }),
  );
  app.enableCors({
    credentials: true,
    origin: parseCorsOrigins(config.get<string>('CORS_ORIGINS', 'http://localhost:3000')),
  });

  const openApi = new DocumentBuilder()
    .setTitle('HiStock API')
    .setDescription('Versioned API for the HiStock business platform')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, openApi));

  await app.listen(config.get<number>('PORT', 3001), '0.0.0.0');
}

void bootstrap();
