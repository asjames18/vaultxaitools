import { NextRequest, NextResponse } from 'next/server';
import {
  createServiceRoleSupabaseClient,
  createStripeClient,
  isServiceConfigurationError,
} from '@/lib/external-services';
import {
  DiagnosticValidationError,
  DIAGNOSTIC_PRICE_CENTS,
  DIAGNOSTIC_PRODUCT_DESCRIPTION,
  DIAGNOSTIC_PRODUCT_NAME,
  validateDiagnosticCheckoutInput,
} from '@/lib/diagnostic';

function requiredSiteUrl(): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!siteUrl) {
    throw new Error('NEXT_PUBLIC_SITE_URL is not configured.');
  }

  return siteUrl.replace(/\/$/, '');
}

export async function POST(request: NextRequest) {
  try {
    const input = validateDiagnosticCheckoutInput(await request.json());
    const siteUrl = requiredSiteUrl();
    const stripe = createStripeClient();
    const supabase = createServiceRoleSupabaseClient();

    const { data: lead, error: leadError } = await supabase
      .from('diagnostic_leads')
      .insert({
        contact_name: input.contactName,
        email: input.email,
        phone: input.phone ?? null,
        business_name: input.businessName,
        website: input.website ?? null,
        industry: input.industry,
        current_platform: input.currentPlatform ?? null,
        monthly_volume: input.monthlyVolume,
        primary_leak: input.primaryLeak,
        desired_outcome: input.desiredOutcome ?? null,
        consent_at: new Date().toISOString(),
        source: input.source ?? null,
        utm_source: input.utmSource ?? null,
        utm_medium: input.utmMedium ?? null,
        utm_campaign: input.utmCampaign ?? null,
      })
      .select('id')
      .single();

    if (leadError || !lead) {
      console.error('Diagnostic lead creation failed:', leadError);
      return NextResponse.json({ error: 'Unable to start checkout. Please try again.' }, { status: 500 });
    }

    let session;
    try {
      session = await stripe.checkout.sessions.create({
        mode: 'payment',
        payment_method_types: ['card'],
        customer_creation: 'always',
        customer_email: input.email,
        invoice_creation: { enabled: true },
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: DIAGNOSTIC_PRODUCT_NAME,
                description: DIAGNOSTIC_PRODUCT_DESCRIPTION,
              },
              unit_amount: DIAGNOSTIC_PRICE_CENTS,
            },
            quantity: 1,
          },
        ],
        success_url: `${siteUrl}/diagnostic/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${siteUrl}/diagnostic?checkout=cancelled`,
        metadata: {
          purchaseType: 'diagnostic',
          diagnosticLeadId: lead.id,
        },
      });
    } catch (stripeError) {
      await supabase
        .from('diagnostic_leads')
        .update({ payment_status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', lead.id);
      throw stripeError;
    }

    if (!session.url) {
      console.error('Stripe returned a diagnostic session without a checkout URL:', session.id);
      return NextResponse.json({ error: 'Unable to start checkout. Please try again.' }, { status: 500 });
    }

    const { error: sessionError } = await supabase
      .from('diagnostic_leads')
      .update({ stripe_session_id: session.id, updated_at: new Date().toISOString() })
      .eq('id', lead.id)
      .eq('payment_status', 'initiated');

    if (sessionError) {
      console.error('Diagnostic checkout session persistence failed:', sessionError);
      return NextResponse.json(
        { error: 'Checkout was created but could not be confirmed. Please contact support before paying.' },
        { status: 500 },
      );
    }

    return NextResponse.json({ url: session.url });
  } catch (error) {
    if (error instanceof DiagnosticValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error('Diagnostic checkout error:', error);
    if (isServiceConfigurationError(error) || error instanceof Error && error.message === 'NEXT_PUBLIC_SITE_URL is not configured.') {
      return NextResponse.json({ error: 'Checkout is temporarily unavailable. Please try again later.' }, { status: 503 });
    }

    return NextResponse.json({ error: 'Unable to start checkout. Please try again.' }, { status: 500 });
  }
}
