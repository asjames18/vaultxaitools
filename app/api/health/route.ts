import { NextResponse } from 'next/server';
import { createClientWithoutCookies } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type CheckStatus = 'healthy' | 'unhealthy';

interface HealthCheck {
  status: CheckStatus;
  message?: string;
  toolCount?: number;
}

function jsonResponse(status: CheckStatus, checks: Record<string, HealthCheck>) {
  return NextResponse.json(
    {
      status,
      timestamp: new Date().toISOString(),
      checks,
    },
    {
      status: status === 'healthy' ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    },
  );
}

/**
 * Reports whether the public application can connect to Supabase and expose a
 * non-empty tool catalog. The response deliberately omits credentials,
 * provider details, infrastructure metadata, and raw database errors.
 */
export async function GET() {
  const missingConfiguration = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  ].filter((key) => !process.env[key]?.trim());

  if (missingConfiguration.length > 0) {
    return jsonResponse('unhealthy', {
      configuration: {
        status: 'unhealthy',
        message: 'Required public catalog configuration is unavailable.',
      },
      database: {
        status: 'unhealthy',
        message: 'Not checked because required configuration is unavailable.',
      },
      catalog: {
        status: 'unhealthy',
        message: 'Not checked because required configuration is unavailable.',
      },
    });
  }

  try {
    const supabase = createClientWithoutCookies();
    const { count, error } = await supabase
      .from('tools')
      .select('*', { count: 'exact', head: true });

    if (error) {
      console.error('Health check catalog query failed:', error.message);
      return jsonResponse('unhealthy', {
        configuration: { status: 'healthy' },
        database: {
          status: 'unhealthy',
          message: 'The public catalog could not be queried.',
        },
        catalog: {
          status: 'unhealthy',
          message: 'Catalog readiness could not be verified.',
        },
      });
    }

    const toolCount = count ?? 0;
    if (toolCount === 0) {
      return jsonResponse('unhealthy', {
        configuration: { status: 'healthy' },
        database: { status: 'healthy' },
        catalog: {
          status: 'unhealthy',
          toolCount,
          message: 'The public tool catalog is empty.',
        },
      });
    }

    return jsonResponse('healthy', {
      configuration: { status: 'healthy' },
      database: { status: 'healthy' },
      catalog: { status: 'healthy', toolCount },
    });
  } catch (error) {
    console.error('Health check failed unexpectedly:', error);
    return jsonResponse('unhealthy', {
      configuration: { status: 'healthy' },
      database: {
        status: 'unhealthy',
        message: 'The public catalog could not be queried.',
      },
      catalog: {
        status: 'unhealthy',
        message: 'Catalog readiness could not be verified.',
      },
    });
  }
}
