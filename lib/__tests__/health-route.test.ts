/** @jest-environment node */

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const originalEnvironment = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
};

function restoreEnvironment() {
  if (originalEnvironment.supabaseUrl === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_URL = originalEnvironment.supabaseUrl;
  }

  if (originalEnvironment.supabaseAnonKey === undefined) {
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  } else {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalEnvironment.supabaseAnonKey;
  }
}

async function loadHealthRoute(createClientMock = jest.fn()) {
  jest.resetModules();
  jest.doMock('@/lib/supabase-server', () => ({
    createClientWithoutCookies: createClientMock,
  }));

  const route = await import('../../app/api/health/route');
  return { GET: route.GET, createClientMock };
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
});

afterEach(() => {
  restoreEnvironment();
  jest.resetModules();
  jest.dontMock('@/lib/supabase-server');
});

describe('GET /api/health', () => {
  it('reports unavailable configuration without leaking environment details', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    const { GET, createClientMock } = await loadHealthRoute();

    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload).toMatchObject({
      status: 'unhealthy',
      checks: {
        configuration: { status: 'unhealthy' },
        catalog: { status: 'unhealthy' },
      },
    });
    expect(JSON.stringify(payload)).not.toContain('NEXT_PUBLIC_SUPABASE_URL');
    expect(createClientMock).not.toHaveBeenCalled();
  });

  it('reports a healthy non-empty catalogue', async () => {
    const select = jest.fn<() => Promise<{ count: number; error: null }>>();
    select.mockResolvedValue({ count: 3, error: null });
    const createClientMock = jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({ select }),
    });
    const { GET } = await loadHealthRoute(createClientMock);

    const response = await GET();

    await expect(response.json()).resolves.toMatchObject({
      status: 'healthy',
      checks: {
        configuration: { status: 'healthy' },
        database: { status: 'healthy' },
        catalog: { status: 'healthy', toolCount: 3 },
      },
    });
    expect(response.status).toBe(200);
  });

  it('reports an unavailable catalogue when the database query fails', async () => {
    const select = jest.fn<() => Promise<{ count: null; error: { message: string } }>>();
    select.mockResolvedValue({ count: null, error: { message: 'connection refused' } });
    const createClientMock = jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({ select }),
    });
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { GET } = await loadHealthRoute(createClientMock);

    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload).toMatchObject({
      status: 'unhealthy',
      checks: {
        database: { status: 'unhealthy' },
        catalog: { status: 'unhealthy' },
      },
    });
    expect(JSON.stringify(payload)).not.toContain('connection refused');
    errorSpy.mockRestore();
  });
});
