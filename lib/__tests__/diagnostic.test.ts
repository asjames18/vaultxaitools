/** @jest-environment node */

import { afterEach, describe, expect, it } from '@jest/globals';
import {
  DiagnosticValidationError,
  DIAGNOSTIC_PRICE_CENTS,
  validateDiagnosticCheckoutInput,
} from '../diagnostic';

const originalStripeSecret = process.env.STRIPE_SECRET_KEY;
const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalStripeSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = originalStripeSecret;

  if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
});

describe('diagnostic checkout validation', () => {
  it('normalizes and accepts a complete valid diagnostic request', () => {
    const result = validateDiagnosticCheckoutInput({
      contactName: '  Jordan   Lee ',
      email: 'Jordan@Example.com ',
      businessName: ' Lee HVAC ',
      industry: 'HVAC',
      monthlyVolume: '50–149',
      primaryLeak: ' After-hours calls do not always reach the on-call technician. ',
      consent: true,
      currentPlatform: ' ServiceTitan ',
      utmSource: ' cold-email ',
    });

    expect(result).toMatchObject({
      contactName: 'Jordan Lee',
      email: 'jordan@example.com',
      businessName: 'Lee HVAC',
      industry: 'HVAC',
      monthlyVolume: '50–149',
      currentPlatform: 'ServiceTitan',
      utmSource: 'cold-email',
      consent: true,
    });
  });

  it('requires explicit consent before a diagnostic checkout can start', () => {
    expect(() => validateDiagnosticCheckoutInput({
      contactName: 'Jordan Lee',
      email: 'jordan@example.com',
      businessName: 'Lee HVAC',
      industry: 'HVAC',
      monthlyVolume: 'Under 50',
      primaryLeak: 'Missed emergency calls after 5 PM.',
      consent: false,
    })).toThrow(DiagnosticValidationError);
  });

  it('rejects unrecognized service verticals and volume bands', () => {
    expect(() => validateDiagnosticCheckoutInput({
      contactName: 'Jordan Lee',
      email: 'jordan@example.com',
      businessName: 'Lee HVAC',
      industry: 'Roofing',
      monthlyVolume: 'Very many',
      primaryLeak: 'Missed emergency calls after 5 PM.',
      consent: true,
    })).toThrow('Please select a valid industry.');
  });

  it('keeps the diagnostic price server-controlled in cents', () => {
    expect(DIAGNOSTIC_PRICE_CENTS).toBe(29_700);
  });

  it('returns a controlled unavailable response when checkout dependencies are missing', async () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://melanatedintech.com';
    delete process.env.STRIPE_SECRET_KEY;

    const { POST } = await import('../../app/api/diagnostic/checkout/route');
    const response = await POST({
      json: async () => ({
        contactName: 'Jordan Lee',
        email: 'jordan@example.com',
        businessName: 'Lee HVAC',
        industry: 'HVAC',
        monthlyVolume: 'Under 50',
        primaryLeak: 'Missed emergency calls after 5 PM.',
        consent: true,
      }),
    } as Parameters<typeof POST>[0]);

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: 'Checkout is temporarily unavailable. Please try again later.',
    });
  });
});
