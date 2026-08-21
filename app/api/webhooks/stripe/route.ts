import { NextRequest, NextResponse } from 'next/server';
import type Stripe from 'stripe';
import {
  createResendClient,
  createServiceRoleSupabaseClient,
  createStripeClient,
  isServiceConfigurationError,
} from '@/lib/external-services';

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  }[character] ?? character));
}

function getDiagnosticBookingUrl(): string {
  const value = process.env.DIAGNOSTIC_BOOKING_URL?.trim();
  if (!value) throw new Error('DIAGNOSTIC_BOOKING_URL is not configured.');

  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol)) {
    throw new Error('DIAGNOSTIC_BOOKING_URL is invalid.');
  }

  return url.toString();
}

async function handleDiagnosticCheckout(
  session: Stripe.Checkout.Session,
  supabase: ReturnType<typeof createServiceRoleSupabaseClient>,
  resend: ReturnType<typeof createResendClient>,
): Promise<NextResponse> {
  const leadId = session.metadata?.diagnosticLeadId;
  if (!leadId) {
    console.error('Diagnostic checkout is missing diagnosticLeadId metadata:', session.id);
    return NextResponse.json({ error: 'Diagnostic checkout metadata is missing' }, { status: 400 });
  }

  const { data: updatedLead, error: paymentError } = await supabase
    .from('diagnostic_leads')
    .update({ payment_status: 'paid', updated_at: new Date().toISOString() })
    .eq('id', leadId)
    .eq('stripe_session_id', session.id)
    .in('payment_status', ['initiated', 'failed'])
    .select('id, contact_name, email, confirmation_sent_at')
    .maybeSingle();

  if (paymentError) {
    console.error('Failed to record diagnostic payment:', paymentError);
    return NextResponse.json({ error: 'Failed to record diagnostic payment' }, { status: 500 });
  }

  let lead = updatedLead;
  if (!lead) {
    const { data: existingLead, error: existingLeadError } = await supabase
      .from('diagnostic_leads')
      .select('id, contact_name, email, confirmation_sent_at, payment_status')
      .eq('id', leadId)
      .eq('stripe_session_id', session.id)
      .maybeSingle();

    if (existingLeadError || !existingLead) {
      console.error('Unable to reconcile diagnostic payment:', existingLeadError);
      return NextResponse.json({ error: 'Diagnostic lead was not found' }, { status: 404 });
    }

    if (existingLead.payment_status !== 'paid') {
      console.error('Diagnostic lead has an unexpected payment status:', existingLead.payment_status);
      return NextResponse.json({ error: 'Diagnostic payment could not be verified' }, { status: 409 });
    }

    lead = existingLead;
  }

  if (lead.confirmation_sent_at) {
    return NextResponse.json({ received: true });
  }

  let bookingUrl: string;
  try {
    bookingUrl = getDiagnosticBookingUrl();
  } catch (error) {
    console.error('Diagnostic booking configuration error:', error);
    return NextResponse.json({ error: 'Diagnostic booking is temporarily unavailable' }, { status: 503 });
  }

  const sendResult = await resend.emails.send({
    from: 'Melanated In Tech <hello@melanatedintech.com>',
    to: lead.email,
    subject: 'Your HVAC Revenue Leak Diagnostic is reserved',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0B2545;padding:32px;">
        <p style="font-size:12px;font-weight:700;letter-spacing:1.2px;color:#F26419;">MELANATED IN TECH</p>
        <h1 style="font-size:28px;line-height:1.2;margin:0 0 16px;">Your Revenue Leak Diagnostic is reserved.</h1>
        <p style="font-size:16px;line-height:1.55;">Hi ${escapeHtml(lead.contact_name)},</p>
        <p style="font-size:16px;line-height:1.55;">We received your $297 payment. Your 45-minute working session will focus on one HVAC revenue leak and will produce a bottleneck map, a conservative opportunity range based on the operating inputs you provide, and a 30-day recommended action sequence.</p>
        <p style="font-size:16px;line-height:1.55;">Choose a time that works for your team:</p>
        <p style="margin:28px 0;"><a href="${bookingUrl}" style="display:inline-block;background:#0B2545;color:#F4F7F6;text-decoration:none;font-weight:700;padding:14px 22px;">Schedule your 45-minute diagnostic</a></p>
        <p style="font-size:15px;line-height:1.55;">Before the session, please have your current operating platform, an approximate monthly inquiry volume, and one recent example of the missed-call, estimate, or reactivation workflow you want to improve.</p>
        <p style="font-size:13px;line-height:1.45;color:#5A7082;">This diagnostic is a bounded working session, not a guarantee of a revenue outcome. We use the information you provide to identify a practical next step.</p>
      </div>
    `,
  });

  if (sendResult.error) {
    console.error('Failed to send diagnostic confirmation:', sendResult.error);
    return NextResponse.json({ error: 'Failed to send diagnostic confirmation' }, { status: 500 });
  }

  const { error: confirmationError } = await supabase
    .from('diagnostic_leads')
    .update({ confirmation_sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', lead.id)
    .is('confirmation_sent_at', null);

  if (confirmationError) {
    console.error('Failed to record diagnostic confirmation:', confirmationError);
    return NextResponse.json({ error: 'Failed to record diagnostic confirmation' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

export async function POST(request: NextRequest) {
  let stripe: ReturnType<typeof createStripeClient>;
  let resend: ReturnType<typeof createResendClient>;
  let supabase: ReturnType<typeof createServiceRoleSupabaseClient>;

  try {
    stripe = createStripeClient();
    resend = createResendClient();
    supabase = createServiceRoleSupabaseClient();
  } catch (error) {
    console.error('Stripe webhook configuration error:', error);
    if (isServiceConfigurationError(error)) {
      return NextResponse.json({ error: 'Webhook service is temporarily unavailable' }, { status: 503 });
    }
    return NextResponse.json({ error: 'Webhook initialization failed' }, { status: 500 });
  }

  const body = await request.text();
  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return NextResponse.json({ error: 'Webhook service is temporarily unavailable' }, { status: 503 });
    }
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
  }

  if (event.type !== 'checkout.session.completed') {
    return NextResponse.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  if (session.metadata?.purchaseType === 'diagnostic') {
    return handleDiagnosticCheckout(session, supabase, resend);
  }

  const customerEmail = session.customer_details?.email;
  const productId = session.metadata?.productId;
  const { error: orderError } = await supabase.from('orders').insert({
    product_id: productId,
    customer_email: customerEmail,
    stripe_session_id: session.id,
    amount_paid: session.amount_total,
    status: 'paid',
  });

  if (orderError) {
    console.error('Failed to record order:', orderError);
    return NextResponse.json({ error: 'Failed to record order' }, { status: 500 });
  }

  const { data: product } = await supabase
    .from('products')
    .select('name, file_url')
    .eq('id', productId)
    .single();

  let downloadUrl = `${process.env.NEXT_PUBLIC_SITE_URL}/checkout/success?session_id=${session.id}`;
  if (product?.file_url) {
    const { data: signed } = await supabase.storage
      .from('products')
      .createSignedUrl(product.file_url, 72 * 3600);
    if (signed?.signedUrl) downloadUrl = signed.signedUrl;
  }

  const productName = product?.name ?? 'Your product';
  const amount = ((session.amount_total ?? 0) / 100).toFixed(2);
  if (customerEmail) {
    await resend.emails.send({
      from: 'Melanated In Tech <hello@melanatedintech.com>',
      to: customerEmail,
      subject: `Your download is ready — ${productName}`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;background:#000;color:#fff;padding:40px;">
          <h1 style="color:#22c55e;font-size:28px;margin-bottom:8px;">Your download is ready.</h1>
          <p style="color:#9ca3af;font-size:14px;margin-bottom:24px;">Order confirmed · $${amount} · Melanated In Tech</p>
          <p style="color:#d1d5db;margin-bottom:8px;">Thank you for purchasing <strong>${productName}</strong>. Your file is ready to download — the link expires in 72 hours.</p>
          <div style="margin:32px 0;"><a href="${downloadUrl}" style="display:inline-block;background:#22c55e;color:#000;font-weight:bold;padding:16px 32px;border-radius:8px;text-decoration:none;font-size:16px;">Download ${productName}</a></div>
          <p style="color:#6b7280;font-size:13px;margin-bottom:4px;">If the button doesn't work, copy this link into your browser:</p>
          <p style="color:#6b7280;font-size:12px;word-break:break-all;margin-bottom:32px;">${downloadUrl}</p>
          <hr style="border:none;border-top:1px solid #1f2937;margin-bottom:24px;" />
          <p style="color:#6b7280;font-size:12px;">Questions? Reply to this email or visit <a href="https://melanatedintech.com" style="color:#22c55e;">melanatedintech.com</a></p>
        </div>
      `,
    });
  }

  return NextResponse.json({ received: true });
}
