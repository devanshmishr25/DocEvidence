import { describe, expect, it } from 'vitest';
import {
  decryptSecret,
  encryptSecret,
  generateApiKey,
  hashPassword,
  sha256Hex,
  signWebhookPayload,
  verifyPassword,
} from '../src/common/crypto';
import { sanitizeDisplayFilename, validateFileMagicAndMime } from '../src/common/file-magic';
import { getAllowedCorsOrigins, normalizeServiceUrl } from '../src/config/env';
import { getBullMqConnectionOptions } from '../src/config/redis';

describe('Crypto & Security Utilities', () => {
  it('hashes and verifies passwords safely with bcrypt', async () => {
    const hash = await hashPassword('StrongPass123!');
    expect(hash).not.toBe('StrongPass123!');
    expect(await verifyPassword('StrongPass123!', hash)).toBe(true);
    expect(await verifyPassword('WrongPass123!', hash)).toBe(false);
  });

  it('encrypts and decrypts webhook secrets via AES-256-GCM', () => {
    const secret = 'whsec_test_secret_value_12345';
    const cipher = encryptSecret(secret);
    expect(cipher).not.toContain(secret);
    expect(decryptSecret(cipher)).toBe(secret);
  });

  it('generates prefixed API keys with SHA-256 hash', () => {
    const key = generateApiKey();
    expect(key.plaintext.startsWith('dmk_live_')).toBe(true);
    expect(key.prefix).toBe(key.plaintext.slice(0, 16));
    expect(key.hash).toBe(sha256Hex(key.plaintext));
  });

  it('produces deterministic HMAC webhook signatures', () => {
    const sig1 = signWebhookPayload('whsec_1', 1700000000, '{"ok":true}');
    const sig2 = signWebhookPayload('whsec_1', 1700000000, '{"ok":true}');
    expect(sig1).toMatch(/^t=1700000000,v1=[a-f0-9]{64}$/);
    expect(sig1).toBe(sig2);
  });
});

describe('File Magic Byte & Filename Validation', () => {
  it('accepts valid PDF magic bytes and rejects spoofed PDF extensions', () => {
    const validPdf = Buffer.from('%PDF-1.7\n1 0 obj\n', 'ascii');
    const info = validateFileMagicAndMime(validPdf, 'application/pdf', '../evil/invoice.pdf');
    expect(info).not.toBeNull();
    expect(info?.mimeType).toBe('application/pdf');
    expect(info?.safeDisplayFilename).toBe('invoice.pdf');

    const spoofed = Buffer.from('MZ\x90\x00executable-payload', 'ascii');
    expect(validateFileMagicAndMime(spoofed, 'application/pdf', 'malware.pdf')).toBeNull();
  });

  it('accepts valid PNG and JPEG headers', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(validateFileMagicAndMime(png, 'image/png', 'scan.png')?.mimeType).toBe('image/png');

    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
    expect(validateFileMagicAndMime(jpg, 'image/jpeg', 'photo.jpg')?.mimeType).toBe('image/jpeg');
  });

  it('sanitizes unsafe path characters in filenames', () => {
    expect(sanitizeDisplayFilename('../../etc/passwd;rm -rf.pdf')).toBe('passwd_rm_-rf.pdf');
  });
});

describe('Cloud Hosting Config Helpers', () => {
  it('normalizes Render internal hostnames vs localhost URLs', () => {
    expect(normalizeServiceUrl('docevidence-ai.onrender.com')).toBe(
      'https://docevidence-ai.onrender.com',
    );
    expect(normalizeServiceUrl('localhost:8000')).toBe('http://localhost:8000');
    expect(normalizeServiceUrl('https://ai.example.com/')).toBe('https://ai.example.com');
  });

  it('deduplicates CORS origins cleanly', () => {
    expect(
      getAllowedCorsOrigins(
        'https://docevidence.vercel.app/',
        'https://preview.vercel.app, https://docevidence.vercel.app',
      ),
    ).toEqual(['https://docevidence.vercel.app', 'https://preview.vercel.app']);
  });

  it('enables TLS and credentials for rediss:// BullMQ connections', () => {
    const tlsOpts = getBullMqConnectionOptions('rediss://default:secret%231@upstash.io:6379');
    expect(tlsOpts).toMatchObject({
      host: 'upstash.io',
      port: 6379,
      username: 'default',
      password: 'secret#1',
      tls: {},
      enableReadyCheck: false,
      maxRetriesPerRequest: null,
    });

    const localOpts = getBullMqConnectionOptions('redis://localhost:6379');
    expect(localOpts.tls).toBeUndefined();
  });
});
