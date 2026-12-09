import { auditDelivery, validatePublicUrl } from './delivery-audit.mjs';

const encodePayload = payload => {
  const raw = btoa(unescape(encodeURIComponent(JSON.stringify(payload))))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  if (raw.length > 18_000) throw new Error('Stripe receipt request is too large.');
  const chunks = {};
  for (let i = 0; i < raw.length; i += 400) chunks[`request_${String(i / 400).padStart(2, '0')}`] = raw.slice(i, i + 400);
  return chunks;
};
async function stripe(env, path, init = {}) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { ...init, headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, ...init.headers } });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message || `Stripe returned HTTP ${r.status}.`);
  return data;
}
export async function createStripeCheckout(env, request, { pageUrl, expectedFiles } = {}) {
  if (!env.STRIPE_SECRET_KEY) return Response.json({ error: 'Stripe is not configured. Connect the requested account and set STRIPE_SECRET_KEY.' }, { status: 503 });
  if (!Array.isArray(expectedFiles) || expectedFiles.length < 1 || expectedFiles.length > 10) throw new Error('Stripe receipts require 1 to 10 expected files.');
  const payload = { pageUrl: validatePublicUrl(pageUrl).href, expectedFiles };
  const origin = new URL(request.url).origin;
  const body = new URLSearchParams({ mode: 'payment', success_url: `${origin}/v1/stripe-receipt?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${origin}/`, submit_type: 'pay', 'line_items[0][price_data][currency]': 'usd', 'line_items[0][price_data][unit_amount]': '25', 'line_items[0][price_data][product_data][name]': 'Digital Delivery Proof Receipt', 'line_items[0][quantity]': '1' });
  for (const [key, value] of Object.entries(encodePayload(payload))) body.set(`metadata[${key}]`, value);
  const session = await stripe(env, 'checkout/sessions', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body });
  return Response.json({ checkoutUrl: session.url, sessionId: session.id, amountUsd: 0.25 });
}
export async function retrieveStripeReceipt(env, sessionId) {
  if (!env.STRIPE_SECRET_KEY) return { error: 'Stripe is not configured.' };
  if (!sessionId || !/^cs_(test|live)_/.test(sessionId)) throw new Error('A valid Stripe Checkout session_id is required.');
  const session = await stripe(env, `checkout/sessions/${encodeURIComponent(sessionId)}`);
  if (session.payment_status !== 'paid') return { error: 'Payment is not complete.', paymentStatus: session.payment_status };
  const keys = Object.keys(session.metadata || {}).filter(k => /^request_\d+$/.test(k)).sort();
  if (!keys.length) throw new Error('Stripe session has no delivery request metadata.');
  const raw = keys.map(k => session.metadata[k]).join('').replace(/-/g, '+').replace(/_/g, '/');
  const payload = JSON.parse(decodeURIComponent(escape(atob(raw + '='.repeat((4 - raw.length % 4) % 4)))));
  return auditDelivery(payload);
}
