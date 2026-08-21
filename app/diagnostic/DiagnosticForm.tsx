'use client';

import { FormEvent, useState } from 'react';

type FormState = {
  contactName: string;
  email: string;
  phone: string;
  businessName: string;
  website: string;
  industry: string;
  currentPlatform: string;
  monthlyVolume: string;
  primaryLeak: string;
  desiredOutcome: string;
  consent: boolean;
};

const initialForm: FormState = {
  contactName: '',
  email: '',
  phone: '',
  businessName: '',
  website: '',
  industry: 'HVAC',
  currentPlatform: '',
  monthlyVolume: '',
  primaryLeak: '',
  desiredOutcome: '',
  consent: false,
};

function labelClassName() {
  return 'mb-2 block font-mono text-xs font-bold tracking-[0.12em] text-slate-300';
}

function fieldClassName() {
  return 'w-full border border-slate-700 bg-slate-900 px-4 py-3 text-base text-white outline-none placeholder:text-slate-500 focus:border-orange-400 focus:ring-1 focus:ring-orange-400';
}

export default function DiagnosticForm() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function attribution() {
    const params = new URLSearchParams(window.location.search);
    return {
      source: 'diagnostic-page',
      utmSource: params.get('utm_source') ?? undefined,
      utmMedium: params.get('utm_medium') ?? undefined,
      utmCampaign: params.get('utm_campaign') ?? undefined,
    };
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!form.consent) {
      setError('Please confirm that you agree to the diagnostic request and follow-up.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/diagnostic/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, ...attribution() }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.url !== 'string') {
        setError(data.error ?? 'Unable to start checkout. Please try again.');
        return;
      }

      window.location.assign(data.url);
    } catch {
      setError('Unable to start checkout. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="border border-slate-700 bg-slate-900/40 p-6 sm:p-8" noValidate>
      <div className="grid gap-6 sm:grid-cols-2">
        <label>
          <span className={labelClassName()}>YOUR NAME *</span>
          <input className={fieldClassName()} autoComplete="name" required value={form.contactName} onChange={(event) => setForm({ ...form, contactName: event.target.value })} />
        </label>
        <label>
          <span className={labelClassName()}>WORK EMAIL *</span>
          <input className={fieldClassName()} type="email" autoComplete="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        </label>
        <label>
          <span className={labelClassName()}>BUSINESS NAME *</span>
          <input className={fieldClassName()} autoComplete="organization" required value={form.businessName} onChange={(event) => setForm({ ...form, businessName: event.target.value })} />
        </label>
        <label>
          <span className={labelClassName()}>PHONE <span className="font-normal tracking-normal text-slate-500">(optional)</span></span>
          <input className={fieldClassName()} type="tel" autoComplete="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
        </label>
        <label>
          <span className={labelClassName()}>SERVICE VERTICAL *</span>
          <select className={fieldClassName()} required value={form.industry} onChange={(event) => setForm({ ...form, industry: event.target.value })}>
            <option value="HVAC">HVAC</option>
            <option value="Plumbing">Plumbing</option>
            <option value="Electrical">Electrical</option>
            <option value="Other">Other local service business</option>
          </select>
        </label>
        <label>
          <span className={labelClassName()}>MONTHLY INQUIRY VOLUME *</span>
          <select className={fieldClassName()} required value={form.monthlyVolume} onChange={(event) => setForm({ ...form, monthlyVolume: event.target.value })}>
            <option value="" disabled>Select one</option>
            <option value="Under 50">Under 50</option>
            <option value="50–149">50–149</option>
            <option value="150–499">150–499</option>
            <option value="500+">500+</option>
            <option value="Not sure">Not sure</option>
          </select>
        </label>
        <label>
          <span className={labelClassName()}>WEBSITE <span className="font-normal tracking-normal text-slate-500">(optional)</span></span>
          <input className={fieldClassName()} type="url" placeholder="https://" value={form.website} onChange={(event) => setForm({ ...form, website: event.target.value })} />
        </label>
        <label>
          <span className={labelClassName()}>CURRENT PLATFORM <span className="font-normal tracking-normal text-slate-500">(optional)</span></span>
          <input className={fieldClassName()} placeholder="e.g., ServiceTitan, Jobber, Housecall Pro" value={form.currentPlatform} onChange={(event) => setForm({ ...form, currentPlatform: event.target.value })} />
        </label>
      </div>

      <label className="mt-6 block">
        <span className={labelClassName()}>PRIMARY REVENUE LEAK *</span>
        <textarea className={`${fieldClassName()} min-h-32 resize-y`} required minLength={10} maxLength={1500} placeholder="For example: emergency calls after 5 PM are not consistently routed to the on-call technician." value={form.primaryLeak} onChange={(event) => setForm({ ...form, primaryLeak: event.target.value })} />
      </label>

      <label className="mt-6 block">
        <span className={labelClassName()}>DESIRED OUTCOME <span className="font-normal tracking-normal text-slate-500">(optional)</span></span>
        <textarea className={`${fieldClassName()} min-h-24 resize-y`} maxLength={1500} placeholder="What would make this diagnostic useful for your team?" value={form.desiredOutcome} onChange={(event) => setForm({ ...form, desiredOutcome: event.target.value })} />
      </label>

      <label className="mt-6 flex items-start gap-3 text-sm leading-6 text-slate-300">
        <input className="mt-1 h-4 w-4 accent-orange-400" type="checkbox" checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} />
        <span>I agree to submit this request and receive the diagnostic payment, booking, and follow-up information from Melanated In Tech.</span>
      </label>

      {error && <p className="mt-5 border border-red-500/60 bg-red-950/40 px-4 py-3 text-sm text-red-200" role="alert">{error}</p>}

      <button className="mt-7 w-full bg-orange-500 px-6 py-4 font-mono text-sm font-bold tracking-wide text-slate-950 transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300" disabled={submitting} type="submit">
        {submitting ? 'OPENING SECURE CHECKOUT…' : 'CONTINUE TO SECURE PAYMENT — $297'}
      </button>
      <p className="mt-4 text-center text-xs leading-5 text-slate-500">Payment is processed by Stripe. The booking link is delivered after payment is confirmed.</p>
    </form>
  );
}
