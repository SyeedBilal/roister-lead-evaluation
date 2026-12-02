import { AIProviderName, AppConfig } from '../config/AppConfig';
import { CloudflareProviderPlugin } from '../plugins/ai/CloudflareProviderPlugin';
import { AITarget, FallbackAIProviderPlugin } from '../plugins/ai/FallbackAIProviderPlugin';
import { GeminiProviderPlugin } from '../plugins/ai/GeminiProviderPlugin';
import { GroqProviderPlugin } from '../plugins/ai/GroqProviderPlugin';
import { NvidiaProviderPlugin } from '../plugins/ai/NvidiaProviderPlugin';
import { OpenAIProviderPlugin } from '../plugins/ai/OpenAIProviderPlugin';
import { IAIProviderPlugin } from '../plugins/contracts/IAIProviderPlugin';
import { IStoragePlugin } from '../plugins/contracts/IStoragePlugin';
import { MinIOStoragePlugin } from '../plugins/storage/MinIOStoragePlugin';
import { S3StoragePlugin } from '../plugins/storage/S3StoragePlugin';
import { PrismaClientManager } from '../shared/database/PrismaClientManager';
import { QueueManager } from '../shared/queue/QueueManager';
import { PluginRegistry } from './PluginRegistry';

export type ProcessRole = 'api' | 'worker';

export const PLUGIN_KEYS = {
  STORAGE: 'storage',
  CSV_PARSER: 'csvParser',
  PDF_PROCESSOR: 'pdfProcessor',
  AI_PROVIDER: 'aiProvider',
} as const;

export function createStoragePlugin(config: AppConfig): IStoragePlugin {
  return config.storageProvider === 's3'
    ? new S3StoragePlugin(config.s3)
    : new MinIOStoragePlugin(config.minio);
}

export function createAIProviderPlugin(config: AppConfig): IAIProviderPlugin {
  const providerOrder: AIProviderName[] = [
    config.ai.provider,
    ...config.ai.fallbackProviders,
  ];
  const seenProviders = new Set<AIProviderName>();
  const targets: AITarget[] = [];

  for (const provider of providerOrder) {
    if (seenProviders.has(provider)) {
      continue;
    }
    seenProviders.add(provider);

    const options = {
      maxRetries: 0,
      maxOutputTokens: config.ai.maxOutputTokens,
    };

    if (provider === 'nvidia') {
      const models =
        config.ai.nvidiaModels.length > 0 ? config.ai.nvidiaModels : [config.ai.nvidiaModel];
      models.forEach((model) => {
        config.ai.nvidiaApiKeys.forEach((key, keyIndex) => {
          targets.push({
            id: `nvidia:key${keyIndex + 1}:${model}`,
            provider,
            model,
            plugin: new NvidiaProviderPlugin(key, model, options),
            maxRequestsPerSecond: config.ai.maxRequestsPerSecond,
            maxRequestsPerMinute: config.ai.maxRequestsPerMinute,
            maxTokensPerMinute: config.ai.maxTokensPerMinute,
          });
        });
      });
    } else if (provider === 'cloudflare') {
      const models =
        config.ai.cloudflareModels.length > 0
          ? config.ai.cloudflareModels
          : [config.ai.cloudflareModel];
      if (config.ai.cloudflareAccountIds.length > 0) {
        models.forEach((model) => {
          config.ai.cloudflareApiTokens.forEach((token, tokenIndex) => {
            const accountId =
              config.ai.cloudflareAccountIds[tokenIndex] ?? config.ai.cloudflareAccountIds[0];
            targets.push({
              id: `cloudflare:acct${tokenIndex + 1}:${model}`,
              provider,
              model,
              plugin: new CloudflareProviderPlugin(accountId, token, model, options),
              maxRequestsPerSecond: config.ai.maxRequestsPerSecond,
              maxRequestsPerMinute: config.ai.maxRequestsPerMinute,
              maxTokensPerMinute: config.ai.maxTokensPerMinute,
            });
          });
        });
      }
    } else if (provider === 'groq') {
      const models = config.ai.groqModels.length > 0 ? config.ai.groqModels : [config.ai.groqModel];
      models.forEach((model) => {
        config.ai.groqApiKeys.forEach((key, keyIndex) => {
          targets.push({
            id: `groq:key${keyIndex + 1}:${model}`,
            provider,
            model,
            plugin: new GroqProviderPlugin(key, model, options),
            maxRequestsPerSecond: config.ai.maxRequestsPerSecond,
            maxRequestsPerMinute: config.ai.maxRequestsPerMinute,
            maxTokensPerMinute: config.ai.maxTokensPerMinute,
          });
        });
      });
    } else if (provider === 'gemini') {
      const models =
        config.ai.geminiModels.length > 0 ? config.ai.geminiModels : [config.ai.geminiModel];
      models.forEach((model) => {
        config.ai.geminiApiKeys.forEach((key, keyIndex) => {
          targets.push({
            id: `gemini:key${keyIndex + 1}:${model}`,
            provider,
            model,
            plugin: new GeminiProviderPlugin(key, model, options),
            maxRequestsPerSecond: config.ai.maxRequestsPerSecond,
            maxRequestsPerMinute: config.ai.maxRequestsPerMinute,
            maxTokensPerMinute: config.ai.maxTokensPerMinute,
          });
        });
      });
    } else {
      const models =
        config.ai.openaiModels.length > 0 ? config.ai.openaiModels : [config.ai.openaiModel];
      models.forEach((model) => {
        config.ai.openaiApiKeys.forEach((key, keyIndex) => {
          targets.push({
            id: `openai:key${keyIndex + 1}:${model}`,
            provider,
            model,
            plugin: new OpenAIProviderPlugin(key, model, options),
            maxRequestsPerSecond: config.ai.maxRequestsPerSecond,
            maxRequestsPerMinute: config.ai.maxRequestsPerMinute,
            maxTokensPerMinute: config.ai.maxTokensPerMinute,
          });
        });
      });
    }
  }

  if (targets.length === 0) {
    if (config.ai.provider === 'nvidia') {
      return new NvidiaProviderPlugin(config.ai.nvidiaApiKey, config.ai.nvidiaModel);
    }
    if (config.ai.provider === 'cloudflare') {
      return new CloudflareProviderPlugin(
        config.ai.cloudflareAccountId,
        config.ai.cloudflareApiToken,
        config.ai.cloudflareModel,
      );
    }
    if (config.ai.provider === 'gemini') {
      return new GeminiProviderPlugin(config.ai.geminiApiKey, config.ai.geminiModel);
    }
    if (config.ai.provider === 'groq') {
      return new GroqProviderPlugin(config.ai.groqApiKey, config.ai.groqModel);
    }
    return new OpenAIProviderPlugin(config.ai.openaiApiKey, config.ai.openaiModel);
  }

  return new FallbackAIProviderPlugin(targets, {
    rateLimitCooldownMs: config.ai.rateLimitCooldownMs,
  });
}

export class InfraContainer {
  public readonly config: AppConfig;
  public readonly prismaManager: PrismaClientManager;
  public readonly queueManager: QueueManager;
  public readonly pluginRegistry: PluginRegistry;

  constructor(public readonly role: ProcessRole) {
    this.config = new AppConfig();
    const dbPoolSize =
      role === 'worker' ? this.config.workerDbPoolSize : this.config.apiDbPoolSize;

    this.prismaManager = new PrismaClientManager(this.config.databaseUrl, dbPoolSize);
    this.queueManager = new QueueManager(this.config.databaseUrl, this.config.pgBossPoolSize);
    this.pluginRegistry = new PluginRegistry();
  }

  public async initialize(): Promise<void> {
    let prismaConnected = false;
    let queueStarted = false;

    try {
      console.log(`[Infra:${this.role}] Connecting to PostgreSQL...`);
      await this.prismaManager.connect();
      prismaConnected = true;

      console.log(`[Infra:${this.role}] Starting pg-boss queue...`);
      await this.queueManager.start();
      queueStarted = true;

      if (this.pluginRegistry.has(PLUGIN_KEYS.STORAGE)) {
        const storage = this.pluginRegistry.get<IStoragePlugin>(PLUGIN_KEYS.STORAGE);
        if (storage instanceof MinIOStoragePlugin) {
          console.log(`[Infra:${this.role}] Ensuring MinIO bucket CORS for ${this.config.corsOrigin}...`);
          await storage.ensureBucketCors(this.config.corsOrigin);
        }
      }

      console.log(`[Infra:${this.role}] Initialization complete.`);
    } catch (error) {
      console.error(`[Infra:${this.role}] Initialization failed; cleaning up partial resources...`);
      if (queueStarted) {
        await this.queueManager.stop().catch(() => undefined);
      }
      if (prismaConnected) {
        await this.prismaManager.disconnect().catch(() => undefined);
      }
      if (this.pluginRegistry.has(PLUGIN_KEYS.STORAGE)) {
        this.pluginRegistry.get<IStoragePlugin>(PLUGIN_KEYS.STORAGE).destroy();
      }
      throw error;
    }
  }

  public async shutdown(): Promise<void> {
    console.log(`[Infra:${this.role}] Shutting down queue, database, and plugins...`);
    await this.queueManager.stop();
    await this.prismaManager.disconnect();
    if (this.pluginRegistry.has(PLUGIN_KEYS.STORAGE)) {
      this.pluginRegistry.get<IStoragePlugin>(PLUGIN_KEYS.STORAGE).destroy();
    }
    console.log(`[Infra:${this.role}] Shutdown complete.`);
  }
}
