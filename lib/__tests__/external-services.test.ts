/** @jest-environment node */

import { afterEach, describe, expect, it } from '@jest/globals';
import {
  ServiceConfigurationError,
  createResendClient,
  createServiceRoleSupabaseClient,
  createStripeClient,
} from '../external-services';

const requiredVariables = [
  'NEXT_PUBLIC_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'STRIPE_SECRET_KEY',
  'RESEND_API_KEY',
] as const;

const originalEnvironment = Object.fromEntries(
  requiredVariables.map((variable) => [variable, process.env[variable]]),
);

function clearEnvironment(...variables: readonly string[]) {
  for (const variable of variables) {
    delete process.env[variable];
  }
}

afterEach(() => {
  for (const variable of requiredVariables) {
    const originalValue = originalEnvironment[variable];
    if (originalValue === undefined) {
      delete process.env[variable];
    } else {
      process.env[variable] = originalValue;
    }
  }
});

describe('external service configuration', () => {
  it('identifies a missing Stripe secret without exposing a value', () => {
    clearEnvironment('STRIPE_SECRET_KEY');

    expect(() => createStripeClient()).toThrow(ServiceConfigurationError);
    expect(() => createStripeClient()).toThrow('Stripe is not configured: STRIPE_SECRET_KEY');
  });

  it('identifies a missing Resend API key', () => {
    clearEnvironment('RESEND_API_KEY');

    expect(() => createResendClient()).toThrow(ServiceConfigurationError);
    expect(() => createResendClient()).toThrow('Resend is not configured: RESEND_API_KEY');
  });

  it('identifies a missing Supabase service-role key', () => {
    clearEnvironment('SUPABASE_SERVICE_ROLE_KEY');

    expect(() => createServiceRoleSupabaseClient()).toThrow(ServiceConfigurationError);
    expect(() => createServiceRoleSupabaseClient()).toThrow('Supabase is not configured: SUPABASE_SERVICE_ROLE_KEY');
  });

  it('allows configuration-dependent route modules to be imported without vendor credentials', async () => {
    clearEnvironment(...requiredVariables);

    await expect(import('../../app/api/checkout/route')).resolves.toBeDefined();
    await expect(import('../../app/api/contact/route')).resolves.toBeDefined();
    await expect(import('../../app/api/orders/by-session/route')).resolves.toBeDefined();
    await expect(import('../../app/api/subscribe/route')).resolves.toBeDefined();
    await expect(import('../../app/api/webhooks/stripe/route')).resolves.toBeDefined();
    await expect(import('../../app/api/admin/workflows/execute/route')).resolves.toBeDefined();
    await expect(import('../../app/api/search/advanced/route')).resolves.toBeDefined();
  });

  it('returns a controlled service-unavailable response from checkout without Stripe configuration', async () => {
    clearEnvironment('STRIPE_SECRET_KEY');
    const { POST } = await import('../../app/api/checkout/route');
    const request = {
      json: async () => ({ productSlug: 'sample-product' }),
    } as Parameters<typeof POST>[0];

    const response = await POST(request);

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: 'Checkout is temporarily unavailable. Please try again later.',
    });
  });

  it('returns a controlled service-unavailable response from subscription without Resend configuration', async () => {
    clearEnvironment('RESEND_API_KEY');
    const { POST } = await import('../../app/api/subscribe/route');
    const request = {
      json: async () => ({ email: 'reader@example.com' }),
    } as Parameters<typeof POST>[0];

    const response = await POST(request);

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: 'Newsletter service is temporarily unavailable. Please try again later.',
    });
  });
});
