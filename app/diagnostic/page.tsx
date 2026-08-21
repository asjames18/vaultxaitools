import type { Metadata } from 'next';
import Link from 'next/link';
import DiagnosticForm from './DiagnosticForm';

export const metadata: Metadata = {
  title: 'HVAC Revenue Leak Diagnostic | Melanated In Tech',
  description:
    'A 45-minute working session to map one HVAC revenue leak, identify a practical recovery path, and receive a 30-day action sequence.',
};

const deliverables = [
  'A map of one missed-call, estimate follow-up, maintenance renewal, or reactivation bottleneck.',
  'A conservative opportunity range based on the operating inputs your team provides.',
  'A clear 30-day action sequence with defined human handoffs and outcome tracking.',
];

export default function DiagnosticPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <section className="border-b border-slate-800">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
          <div>
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-orange-400">MELANATED IN TECH / HVAC REVENUE SYSTEMS</p>
            <h1 className="mt-5 max-w-3xl font-serif text-5xl leading-[1.02] text-white sm:text-6xl">
              Find the revenue leak before you buy another tool.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
              The HVAC Revenue Leak Diagnostic is a paid 45-minute working session for teams that want a practical plan for one missed-call, estimate, maintenance, or reactivation workflow.
            </p>
            <div className="mt-9 flex flex-wrap items-end gap-x-8 gap-y-3 border-y border-slate-700 py-5">
              <div><p className="font-mono text-xs tracking-wider text-slate-400">INVESTMENT</p><p className="mt-1 text-3xl font-bold text-orange-400">$297</p></div>
              <div><p className="font-mono text-xs tracking-wider text-slate-400">FORMAT</p><p className="mt-1 text-base font-semibold text-white">45-minute working session</p></div>
              <div><p className="font-mono text-xs tracking-wider text-slate-400">FOCUS</p><p className="mt-1 text-base font-semibold text-white">One measurable bottleneck</p></div>
            </div>
          </div>
          <aside className="border border-slate-700 bg-slate-900/40 p-7 sm:p-9">
            <p className="font-mono text-xs font-bold tracking-[0.16em] text-orange-400">WHAT YOU RECEIVE</p>
            <ul className="mt-6 space-y-5">
              {deliverables.map((deliverable, index) => (
                <li key={deliverable} className="flex gap-4 text-slate-200">
                  <span className="font-mono text-sm font-bold text-orange-400">0{index + 1}</span>
                  <span className="leading-6">{deliverable}</span>
                </li>
              ))}
            </ul>
            <p className="mt-8 border-t border-slate-700 pt-5 text-sm leading-6 text-slate-400">
              This is a bounded assessment, not a generic AI audit or a promise of a revenue result. You receive a usable next-step plan whether or not you pursue a Recovery Pilot.
            </p>
          </aside>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-6 py-16 lg:py-20">
        <div className="mb-8">
          <p className="font-mono text-xs font-bold tracking-[0.2em] text-orange-400">REQUEST YOUR SESSION</p>
          <h2 className="mt-3 font-serif text-4xl leading-tight text-white">Tell us which workflow needs attention.</h2>
          <p className="mt-4 max-w-2xl leading-7 text-slate-300">
            Submit the short intake, then complete payment securely through Stripe. After payment, you will receive the booking link and preparation details by email.
          </p>
        </div>
        <DiagnosticForm />
        <p className="mt-7 text-sm leading-6 text-slate-500">
          By submitting, you agree that Melanated In Tech may use your information to provide and follow up on this diagnostic. Read our{' '}
          <Link className="text-orange-400 underline underline-offset-4 hover:text-orange-300" href="/privacy">Privacy Policy</Link>.
        </p>
      </section>
    </main>
  );
}
