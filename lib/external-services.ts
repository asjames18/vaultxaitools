import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Resend } from 'resend';
import Stripe from 'stripe';

/**
 * Raised when an API route requires a service that has not been configured.
 * The message identifies configuration only; it never includes a secret value.
 */
export class ServiceConfigurationError extends Error {
  constructor(
    public readonly service: 'Supabase' | 'Stripe' | 'Resend',
    public readonly variable: string,
  ) {
    super(`${service} is not configured: ${variable}`);
    this.name = 'ServiceConfigurationError';
  }
}

function requireEnvironmentVariable(
  service: ServiceConfigurationError['service'],
  variable: string,
): string {
  const value = process.env[variable]?.trim();
  if (!value) {
    throw new ServiceConfigurationError(service, variable);
  }
  return value;
}

export function createPublicSupabaseClient(): SupabaseClient {
  return createClient(
    requireEnvironmentVariable('Supabase', 'NEXT_PUBLIC_SUPABASE_URL'),
    requireEnvironmentVariable('Supabase', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'),
  );
}

export function createServiceRoleSupabaseClient(): SupabaseClient {
  return createClient(
    requireEnvironmentVariable('Supabase', 'NEXT_PUBLIC_SUPABASE_URL'),
    requireEnvironmentVariable('Supabase', 'SUPABASE_SERVICE_ROLE_KEY'),
  );
}

export function createStripeClient(): Stripe {
  return new Stripe(requireEnvironmentVariable('Stripe', 'STRIPE_SECRET_KEY'));
}

export function createResendClient(): Resend {
  return new Resend(requireEnvironmentVariable('Resend', 'RESEND_API_KEY'));
}

/**
 * Provides a safe, user-facing response for routes whose required integration
 * is not configured. The underlying error remains available only in server logs.
 */
export function isServiceConfigurationError(error: unknown): error is ServiceConfigurationError {
  return error instanceof ServiceConfigurationError;
}
