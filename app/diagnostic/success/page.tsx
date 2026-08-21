import { Suspense } from 'react';
import type { Metadata } from 'next';
import DiagnosticSuccessContent from './DiagnosticSuccessContent';

export const metadata: Metadata = {
  title: 'Diagnostic Payment Received | Melanated In Tech',
  robots: { index: false, follow: false },
};

export default function DiagnosticSuccessPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-950 px-6 py-20 text-center text-slate-100">Confirming your payment…</main>}>
      <DiagnosticSuccessContent />
    </Suspense>
  );
}
