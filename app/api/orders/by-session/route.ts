import { NextRequest, NextResponse } from 'next/server';
import {
  createServiceRoleSupabaseClient,
  createStripeClient,
  isServiceConfigurationError,
} from '@/lib/external-services';

export async function GET(request: NextRequest) {
  const sessionId = new URL(request.url).searchParams.get('session_id');

  if (!sessionId) {
    return NextResponse.json({ error: 'session_id required' }, { status: 400 });
  }

  try {
    const supabase = createServiceRoleSupabaseClient();
    const { data: order, error } = await supabase
      .from('orders')
      .select('*, products(name, file_url)')
      .eq('stripe_session_id', sessionId)
      .eq('status', 'paid')
      .single();

    if (error || !order) {
      // The webhook may not have populated the order yet, so confirm payment with Stripe.
      try {
        const stripe = createStripeClient();
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        if (session.payment_status !== 'paid') {
          return NextResponse.json({ error: 'Payment not confirmed' }, { status: 402 });
        }
        return NextResponse.json({
          productName: session.metadata?.productSlug ?? 'Your product',
          fileUrl: null,
          customerEmail: session.customer_details?.email,
        });
      } catch (stripeError) {
        if (isServiceConfigurationError(stripeError)) {
          throw stripeError;
        }
        return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      }
    }

    // Increment download count.
    await supabase
      .from('orders')
      .update({ download_count: (order.download_count ?? 0) + 1 })
      .eq('id', order.id);

    // Generate a signed URL valid for one hour from Supabase Storage.
    const filePath = (order.products as { file_url?: string } | null)?.file_url;
    let signedUrl: string | null = null;
    if (filePath) {
      const { data: signed } = await supabase.storage
        .from('products')
        .createSignedUrl(filePath.replace('products/', ''), 3600);
      signedUrl = signed?.signedUrl ?? null;
    }

    return NextResponse.json({
      productName: (order.products as { name?: string } | null)?.name,
      fileUrl: signedUrl,
      customerEmail: order.customer_email,
    });
  } catch (error) {
    console.error('Order lookup error:', error);
    if (isServiceConfigurationError(error)) {
      return NextResponse.json(
        { error: 'Order lookup is temporarily unavailable. Please try again later.' },
        { status: 503 },
      );
    }
    return NextResponse.json({ error: 'Failed to retrieve order' }, { status: 500 });
  }
}
