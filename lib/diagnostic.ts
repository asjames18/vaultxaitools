export const DIAGNOSTIC_PRICE_CENTS = 29_700;
export const DIAGNOSTIC_PRODUCT_NAME = 'HVAC Revenue Leak Diagnostic';
export const DIAGNOSTIC_PRODUCT_DESCRIPTION =
  'A 45-minute HVAC revenue recovery review with a bottleneck map and 30-day action sequence.';

export const diagnosticIndustries = ['HVAC', 'Plumbing', 'Electrical', 'Other'] as const;
export const diagnosticMonthlyVolumes = ['Under 50', '50–149', '150–499', '500+', 'Not sure'] as const;

type DiagnosticIndustry = (typeof diagnosticIndustries)[number];
type DiagnosticMonthlyVolume = (typeof diagnosticMonthlyVolumes)[number];

export interface DiagnosticCheckoutInput {
  contactName: string;
  email: string;
  businessName: string;
  industry: DiagnosticIndustry;
  monthlyVolume: DiagnosticMonthlyVolume;
  primaryLeak: string;
  consent: true;
  phone?: string;
  website?: string;
  currentPlatform?: string;
  desiredOutcome?: string;
  source?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

export class DiagnosticValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DiagnosticValidationError';
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new DiagnosticValidationError('Invalid diagnostic checkout request.');
  }

  return value as Record<string, unknown>;
}

function requiredString(record: Record<string, unknown>, field: string, label: string, min: number, max: number): string {
  const value = record[field];
  if (typeof value !== 'string') {
    throw new DiagnosticValidationError(`${label} is required.`);
  }

  const normalized = value.trim().replace(/\s+/g, ' ');
  if (normalized.length < min || normalized.length > max) {
    throw new DiagnosticValidationError(`${label} must be between ${min} and ${max} characters.`);
  }

  return normalized;
}

function optionalString(record: Record<string, unknown>, field: string, max: number): string | undefined {
  const value = record[field];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') {
    throw new DiagnosticValidationError(`${field} must be a string.`);
  }

  const normalized = value.trim().replace(/\s+/g, ' ');
  if (normalized.length > max) {
    throw new DiagnosticValidationError(`${field} must not exceed ${max} characters.`);
  }

  return normalized || undefined;
}

function requiredChoice<T extends readonly string[]>(
  record: Record<string, unknown>,
  field: string,
  label: string,
  choices: T,
): T[number] {
  const value = record[field];
  if (typeof value !== 'string' || !choices.includes(value)) {
    throw new DiagnosticValidationError(`Please select a valid ${label}.`);
  }

  return value as T[number];
}

function email(value: string): string {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new DiagnosticValidationError('Enter a valid work email address.');
  }

  return value.toLowerCase();
}

function optionalUrl(record: Record<string, unknown>): string | undefined {
  const value = optionalString(record, 'website', 2_048);
  if (!value) return undefined;

  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('Unsupported protocol');
    }
  } catch {
    throw new DiagnosticValidationError('Enter a valid website URL.');
  }

  return value;
}

export function validateDiagnosticCheckoutInput(input: unknown): DiagnosticCheckoutInput {
  const record = asRecord(input);
  const contactName = requiredString(record, 'contactName', 'Your name', 2, 120);
  const emailAddress = email(requiredString(record, 'email', 'Work email', 3, 254));
  const businessName = requiredString(record, 'businessName', 'Business name', 2, 160);
  const industry = requiredChoice(record, 'industry', 'industry', diagnosticIndustries);
  const monthlyVolume = requiredChoice(record, 'monthlyVolume', 'monthly volume', diagnosticMonthlyVolumes);
  const primaryLeak = requiredString(record, 'primaryLeak', 'Primary revenue leak', 10, 1_500);

  if (record.consent !== true) {
    throw new DiagnosticValidationError('Consent is required to request a diagnostic.');
  }

  return {
    contactName,
    email: emailAddress,
    businessName,
    industry,
    monthlyVolume,
    primaryLeak,
    consent: true,
    phone: optionalString(record, 'phone', 40),
    website: optionalUrl(record),
    currentPlatform: optionalString(record, 'currentPlatform', 160),
    desiredOutcome: optionalString(record, 'desiredOutcome', 1_500),
    source: optionalString(record, 'source', 120),
    utmSource: optionalString(record, 'utmSource', 120),
    utmMedium: optionalString(record, 'utmMedium', 120),
    utmCampaign: optionalString(record, 'utmCampaign', 120),
  };
}
