import { NextRequest, NextResponse } from 'next/server';
import {
  createServiceRoleSupabaseClient,
  isServiceConfigurationError,
} from '@/lib/external-services';

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get('session_id')?.trim();
  if (!sessionId || sessionId.length > 255) {
    return NextResponse.json({ error: 'A valid checkout session is required.' }, { status: 400 });
  }

  try {
    const supabase = createServiceRoleSupabaseClient();
    const { data: lead, error } = await supabase
      .from('diagnostic_leads')
      .select('payment_status, confirmation_sent_at')
      .eq('stripe_session_id', sessionId)
      .maybeSingle();

    if (error) {
      console.error('Failed to load diagnostic status:', error);
      return NextResponse.json({ error: 'Unable to confirm the diagnostic payment.' }, { status: 500 });
    }

    if (!lead) {
      return NextResponse.json({ paymentStatus: 'processing', confirmationSent: false });
    }

    return NextResponse.json({
      paymentStatus: lead.payment_status,
      confirmationSent: Boolean(lead.confirmation_sent_at),
    });
  } catch (error) {
    console.error('Diagnostic status configuration error:', error);
    if (isServiceConfigurationError(error)) {
      return NextResponse.json({ error: 'Diagnostic status is temporarily unavailable.' }, { status: 503 });
    }

    return NextResponse.json({ error: 'Unable to confirm the diagnostic payment.' }, { status: 500 });
  }
}
