/**
 * Tests for admin auto-approval when adding sources via /kaynak or !kaynak
 */

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert';
import { isAdmin } from '../src/utils/forAdmins';
import { saveSourceToDatabase } from '../src/commands/kaynak';

describe('isAdmin', () => {
  const originalAdminChId = process.env.ADMIN_CH_ID;

  afterEach(() => {
    if (originalAdminChId === undefined) {
      delete process.env.ADMIN_CH_ID;
    } else {
      process.env.ADMIN_CH_ID = originalAdminChId;
    }
  });

  it('should return true for active members of ADMIN_CH_ID', async () => {
    process.env.ADMIN_CH_ID = '-1001234567890';
    for (const status of ['creator', 'administrator', 'member']) {
      const result = await isAdmin({
        from: { id: 42 },
        telegram: {
          getChatMember: async (chatId, userId) => {
            assert.strictEqual(chatId, '-1001234567890');
            assert.strictEqual(userId, 42);
            return { status };
          }
        }
      });
      assert.strictEqual(result, true, `Expected status "${status}" to be admin`);
    }
  });

  it('should return false for left or kicked users', async () => {
    process.env.ADMIN_CH_ID = '-1001234567890';
    for (const status of ['left', 'kicked']) {
      const result = await isAdmin({
        from: { id: 42 },
        telegram: {
          getChatMember: async () => ({ status })
        }
      });
      assert.strictEqual(result, false, `Expected status "${status}" not to be admin`);
    }
  });

  it('should return false when ADMIN_CH_ID is not set', async () => {
    delete process.env.ADMIN_CH_ID;
    const result = await isAdmin({
      from: { id: 42 },
      telegram: {
        getChatMember: async () => {
          throw new Error('Should not be called');
        }
      }
    });
    assert.strictEqual(result, false);
  });

  it('should return false when getChatMember throws', async () => {
    process.env.ADMIN_CH_ID = '-1001234567890';
    const result = await isAdmin({
      from: { id: 42 },
      telegram: {
        getChatMember: async () => {
          throw new Error('Bad Request: user not found');
        }
      }
    });
    assert.strictEqual(result, false);
  });
});

describe('saveSourceToDatabase auto-approval', () => {
  const baseSource = {
    url: 'https://example.com',
    title: 'Example',
    description: 'Test source',
    hashtags: ['js'],
    groupName: 'Test Group',
    tgChannel: -100111,
    tgUser: 42,
    tgUsername: 'adminuser'
  };

  it('should insert approved = true when source.approved is true', async () => {
    const calls: { text: string; params?: any[] }[] = [];
    const mockQuery: any = async (text: string, params?: any[]) => {
      calls.push({ text, params });
      return { rows: [{ id: 10 }] };
    };

    const id = await saveSourceToDatabase({ ...baseSource, approved: true }, [1], mockQuery);

    assert.strictEqual(id, 10);
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(calls[0].params?.[7], true);
    assert.strictEqual(calls[0].params?.[8], true);
  });

  it('should insert approved = false when source.approved is false or omitted', async () => {
    const calls: { text: string; params?: any[] }[] = [];
    const mockQuery: any = async (text: string, params?: any[]) => {
      calls.push({ text, params });
      return { rows: [{ id: 11 }] };
    };

    const id = await saveSourceToDatabase({ ...baseSource }, [], mockQuery);

    assert.strictEqual(id, 11);
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].params?.[7], false);
    assert.strictEqual(calls[0].params?.[8], true);
  });
});
