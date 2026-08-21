'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

type ConfirmationState = 'loading' | 'paid' | 'processing' | 'error';

export default function DiagnosticSuccessContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const [state, setState] = useState<ConfirmationState>(sessionId ? 'loading' : 'error');
  const [message, setMessage] = useState(sessionId ? '' : 'No checkout session was found in this link.');

  useEffect(() => {
    if (!sessionId) return;

    let active = true;
    let attempts = 0;
    const maxAttempts = 8;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const checkStatus = async () => {
      try {
        const response = await fetch(`/api/diagnostic/by-session?session_id=${encodeURIComponent(sessionId)}`, { cache: 'no-store' });
        const data = await response.json();
        if (!active) return;

        if (!response.ok) {
          setState('error');
          setMessage(data.error ?? 'We could not confirm the diagnostic payment.');
          return;
        }

        if (data.paymentStatus === 'paid') {
          setState('paid');
          return;
        }

        attempts += 1;
        if (attempts >= maxAttempts) {
          setState('processing');
          setMessage('Your payment is still being confirmed. Please check your email shortly; if no message arrives, contact us with your Stripe receipt.');
          return;
        }

        timer = setTimeout(checkStatus, 2500);
      } catch {
        if (!active) return;
        setState('error');
        setMessage('We could not confirm the diagnostic payment. Please contact us with your Stripe receipt.');
      }
    };

    void checkStatus();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [sessionId]);

  const isPaid = state === 'paid';
  const title = isPaid ? 'Payment received. Your diagnostic is ready to schedule.' : state === 'loading' ? 'Confirming your payment…' : state === 'processing' ? 'We are finishing your confirmation.' : 'We need to confirm your payment.';

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100 sm:py-24">
      <section className="mx-auto max-w-2xl border border-slate-700 bg-slate-900/40 p-8 sm:p-12">
        <p className="font-mono text-xs font-bold tracking-[0.2em] text-orange-400">MELANATED IN TECH / REVENUE SYSTEMS</p>
        <h1 className="mt-5 font-serif text-4xl leading-tight text-white sm:text-5xl">{title}</h1>
        {state === 'loading' && <p className="mt-6 text-lg leading-8 text-slate-300">Please keep this page open for a moment while we receive the verified payment event.</p>}
        {isPaid && (
          <div className="mt-8 space-y-5 text-lg leading-8 text-slate-300">
            <p>Thank you. We sent your booking link and preparation details to the email address used at checkout.</p>
            <p>Before the 45-minute session, please have your current operating platform, an approximate monthly inquiry volume, and one recent example of the missed-call, estimate, maintenance, or reactivation workflow you want to improve.</p>
            <p className="border-l-2 border-orange-400 pl-5 text-base text-slate-400">This is a bounded working session. It produces a practical next-step plan and does not promise a revenue outcome.</p>
          </div>
        )}
        {(state === 'processing' || state === 'error') && <p className="mt-6 text-lg leading-8 text-slate-300">{message}</p>}
        <div className="mt-10 flex flex-wrap gap-4">
          <Link className="bg-orange-500 px-5 py-3 font-mono text-sm font-bold tracking-wide text-slate-950 hover:bg-orange-400" href="/">RETURN TO SITE</Link>
          <Link className="border border-slate-600 px-5 py-3 font-mono text-sm font-bold tracking-wide text-slate-200 hover:border-orange-400 hover:text-orange-300" href="/contact">CONTACT SUPPORT</Link>
        </div>
      </section>
    </main>
  );
}
