import {
  S3Client,
  ListObjectsV2Command,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { NodeHttpHandler } from '@smithy/node-http-handler';
import { Agent as HttpAgent } from 'http';
import { Agent as HttpsAgent } from 'https';
import { ResilienceConfig, ConfigMetadata } from '@/types/config';

// Create HTTP agents with connection pooling and keepAlive
const httpAgent = new HttpAgent({
  keepAlive: true,
  maxSockets: 50,
  keepAliveMsecs: 30000,
});

const httpsAgent = new HttpsAgent({
  keepAlive: true,
  maxSockets: 50,
  keepAliveMsecs: 30000,
});

// Singleton S3 client with optimized configuration
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  requestHandler: new NodeHttpHandler({
    httpAgent,
    httpsAgent,
    connectionTimeout: 60000, // 60 seconds - your network is extremely slow to AWS
    socketTimeout: 30000, // 30 seconds for data transfer
  }),
  maxAttempts: 3, // Allow retries for slow connections
  forcePathStyle: true, // Use path-style URLs to fix DNS resolution issue
});

const BUCKET = process.env.S3_BUCKET || 'gw-stormbreaker';
const PREFIX = 'portkey-resilience-config';

export async function listConfigs(env: 'dev' | 'prod'): Promise<ConfigMetadata[]> {
  const command = new ListObjectsV2Command({
    Bucket: BUCKET,
    Prefix: `${PREFIX}/${env}/`,
  });

  const response = await s3Client.send(command);

  if (!response.Contents) {
    return [];
  }

  return response.Contents
    .filter(item => item.Key && item.Key.endsWith('.json'))
    .map(item => {
      const key = item.Key!;
      const parts = key.split('/');
      const filename = parts[parts.length - 1];
      const name = filename.replace('.json', '');

      return {
        name,
        hasResponseFormat: false, // Will be determined when config is loaded
        lastModified: item.LastModified,
        size: item.Size,
      };
    })
    .filter(config => config.name.length > 0);
}

export async function getConfig(env: string, name: string): Promise<ResilienceConfig> {
  const key = `${PREFIX}/${env}/${name}.json`;

  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: key,
  });

  const response = await s3Client.send(command);

  if (!response.Body) {
    throw new Error('Config not found');
  }

  const bodyString = await response.Body.transformToString();
  return JSON.parse(bodyString) as ResilienceConfig;
}

export async function putConfig(
  env: string,
  name: string,
  config: ResilienceConfig
): Promise<void> {
  const key = `${PREFIX}/${env}/${name}.json`;

  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: JSON.stringify(config, null, 2),
    ContentType: 'application/json',
  });

  await s3Client.send(command);
}

export async function deleteConfig(env: string, name: string): Promise<void> {
  const key = `${PREFIX}/${env}/${name}.json`;

  const command = new DeleteObjectCommand({
    Bucket: BUCKET,
    Key: key,
  });

  await s3Client.send(command);
}
