import { z } from 'zod';

export const INGEST_TYPES = ['visit', 'submit', 'mousemove', 'click', 'heartbeat', 'leave', 'trap'] as const;

export const signalFingerprintSchema = z
  .object({
    userAgent: z.string().max(600).optional(),
    language: z.string().max(32).optional(),
    languages: z.array(z.string().max(32)).max(12).optional(),
    timezone: z.string().max(64).optional(),
    tzOffsetMin: z.number().min(-900).max(900).optional(),
    screen: z.string().max(32).optional(),
    viewport: z.string().max(32).optional(),
    platform: z.string().max(64).optional(),
    cores: z.number().min(0).max(512).optional(),
    memory: z.number().min(0).max(2048).optional(),
    touch: z.boolean().optional(),
    webgl: z.string().max(300).optional(),
    webglVendor: z.string().max(160).optional(),
    webdriver: z.boolean().optional(),
    headless: z.boolean().optional(),
    automation: z.array(z.string().max(64)).max(12).optional(),
    plugins: z.number().min(0).max(200).optional(),
    canvasHash: z.string().max(32).optional(),
    fonts: z.array(z.string().max(64)).max(40).optional(),
    pointerEvents: z.number().min(0).max(1_000_000).optional(),
    keyEvents: z.number().min(0).max(1_000_000).optional(),
    human: z.boolean().optional(),
    baitRead: z.array(z.string().max(64)).max(20).optional(),
    baitCount: z.number().min(0).max(100).optional(),
    channel: z.string().max(32).optional(),
    uaData: z
      .object({
        brands: z.array(z.string().max(80)).max(8).optional(),
        mobile: z.boolean().optional(),
        platform: z.string().max(40).optional(),
      })
      .optional()
      .nullable(),
    appVersion: z.string().max(300).optional(),
    appName: z.string().max(80).optional(),
    vendor: z.string().max(80).optional(),
  })
  .catchall(z.unknown());

export const ingestSchema = z.object({
  slug: z.string().max(64).optional().nullable(),
  type: z.enum(INGEST_TYPES),
  data: z.record(z.string(), z.unknown()).optional(),
});

export const createTrapSchema = z.object({
  label: z.string().max(60).optional(),
  platform: z.string().max(24).optional(),
  decoyIdentity: z.string().max(64).optional(),
  decoyEmail: z.string().max(80).optional(),
  note: z.string().max(160).optional(),
  captcha: z.boolean().optional(),
});

export const updateTrapSchema = z.object({
  active: z.boolean().optional(),
  label: z.string().max(60).optional(),
  decoyIdentity: z.string().max(64).optional(),
  decoyEmail: z.string().max(80).optional(),
  note: z.string().max(160).optional(),
  captcha: z.boolean().optional(),
});

export const alertConfigSchema = z.object({
  webhookUrl: z
    .string()
    .max(500)
    .url()
    .refine((u) => /^https?:\/\//i.test(u), 'Webhook URL must start with http:// or https://')
    .optional()
    .or(z.literal('')),
  minRisk: z.number().int().min(0).max(100).optional(),
  enabled: z.boolean().optional(),
  webhookSecret: z.string().max(200).optional().or(z.literal('')),
});

export const simulateSchema = z.object({
  scenario: z.string().min(1).max(40),
});

export type IngestPayload = z.infer<typeof ingestSchema>;
