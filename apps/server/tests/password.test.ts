import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/lib/password.js';

describe('scrypt 密码哈希', () => {
  it('可校验正确密码并拒绝错误密码', async () => {
    const encoded = await hashPassword('Chengxing@2026');
    expect(encoded.startsWith('scrypt$')).toBe(true);
    expect(encoded).not.toContain('Chengxing@2026');
    await expect(verifyPassword('Chengxing@2026', encoded)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', encoded)).resolves.toBe(false);
  });

  it('同一密码使用不同盐，畸形哈希安全返回 false', async () => {
    const [first, second] = await Promise.all([hashPassword('Sales@2026'), hashPassword('Sales@2026')]);
    expect(first).not.toBe(second);
    await expect(verifyPassword('Sales@2026', 'invalid')).resolves.toBe(false);
    await expect(verifyPassword('Sales@2026', 'scrypt$bad$data')).resolves.toBe(false);
  });
});
