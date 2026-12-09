import { Hono } from 'hono';
import { HTTPFacilitatorClient } from '@x402/core/server';
import { paymentMiddleware, x402ResourceServer } from '@x402/hono';
import { ExactEvmScheme } from '@x402/evm/exact/server';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { auditDelivery, auditOfferPreview, inspectOfferPage } from './delivery-audit.mjs';
import { createMcpServer } from './mcp-server.mjs';
import { packageVisualReceipt } from './visual-receipt.mjs';
import { createStripeCheckout, retrieveStripeReceipt } from './stripe-payment.mjs';

const app=new Hono(),price='$0.25',route='/v1/delivery/receipt';
const paymentServer=new x402ResourceServer(new HTTPFacilitatorClient({url:'https://facilitator.payai.network'})).register('eip155:8453',new ExactEvmScheme());
const paymentRoutes=payTo=>({'POST /v1/delivery/receipt':{accepts:{scheme:'exact',network:'eip155:8453',price,payTo},description:'Verify a public offer page against up to 10 delivered files and package a checksummed LoaF, PNGSpeak and gptgif receipt.',mimeType:'application/json',serviceName:'Digital Delivery Proof'}});
async function paid(c,next){const r=await paymentMiddleware(paymentRoutes(c.env.PAY_TO),paymentServer)(c,next);if(r?.status===402&&r.headers.has('payment-required')){const h=new Headers(r.headers);h.set('Content-Type','application/json; charset=utf-8');return new Response(atob(h.get('payment-required')),{status:402,headers:h});}return r;}
async function makeReceipt(report){const {loaf,carriers}=await packageVisualReceipt(report,{maxBytes:32000});return {report,loafText:loaf.text,archiveBytes:loaf.encodedBytes,files:loaf.files,visualShards:carriers};}
app.get('/health',c=>c.json({ok:true,service:'digital-delivery-proof',version:'0.1.1'}));
app.get('/',c=>c.html(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Digital Delivery Proof</title><style>body{font:16px/1.55 system-ui;max-width:850px;margin:3rem auto;padding:0 1rem;color:#172330}code{background:#f1f4f7;padding:.15rem .3rem}li{margin:.5rem 0}</style><h1>Digital Delivery Proof</h1><p>Before you share a download offer, confirm its public file links open the expected files. Compare optional SHA-256 baselines and create a portable LoaF receipt with PNGSpeak and gptgif carriers.</p><h2>Free trial</h2><ul><li><code>POST /v1/offer/inspect</code> reads public static page metadata and lists likely downloadable links.</li><li><code>POST /v1/delivery/preview</code> verifies one expected file against an offer page.</li></ul><h2>Complete receipt</h2><p><code>POST /v1/delivery/receipt</code> costs US$0.25 in USDC on Base and checks up to 10 explicitly listed files, within bounded download limits.</p><p>Public HTTPS only. Robots.txt is checked. Files are read in memory and never retained. The service does not submit forms, place orders, access mailboxes or prove email inbox placement.</p><p><a href="/openapi.json">OpenAPI</a> · <a href="/payments">Payment methods</a> · MCP at <code>/mcp</code></p>`));
app.get('/payments',c=>c.html('<!doctype html><meta charset="utf-8"><title>Payment methods</title><h1>Digital Delivery Proof payments</h1><p>US$0.25 for each complete receipt via x402 in USDC on Base.</p><p>ETH/EVM: 0x8CDcbCAC0453b1e94aFf0DDB552d409fea6b7F9F</p><p>BTC: bc1q7x4n86m5u8lkekzlqjwqnx2fdjdzm0elgwuud5</p><p>Interac e-Transfer or PayPal: jeremy@jeremycarter.ca</p><p>Crypto and email payments are manual and do not automatically unlock receipts. Stripe Checkout requires the operator to configure a Stripe secret.</p>'));
app.get('/openapi.json',c=>c.json({openapi:'3.1.0',info:{title:'Digital Delivery Proof',version:'0.1.1'},servers:[{url:'https://digital-delivery-proof.defcronyke.workers.dev'}],paths:{'/health':{get:{summary:'Health check'}},'/mcp':{post:{summary:'MCP streamable HTTP'}},'/v1/offer/inspect':{post:{summary:'Inspect a public offer page'}},'/v1/delivery/preview':{post:{summary:'One-file free delivery trial'}},'/v1/delivery/receipt':{post:{summary:'Paid multi-file delivery receipt',responses:{'402':{description:'x402 payment required'}}}},'/v1/stripe-checkout':{post:{summary:'Create Stripe Checkout session'}},'/v1/stripe-receipt':{get:{summary:'Verify paid Stripe receipt'}},'/payments':{get:{summary:'Payment methods'}}}}));
app.get('/.well-known/x402',c=>c.json({version:1,resource:`https://digital-delivery-proof.defcronyke.workers.dev${route}`,accepts:[{scheme:'exact',network:'eip155:8453',asset:'USDC',amount:'250000',payTo:c.env.PAY_TO}]}));
app.post('/v1/offer/inspect',async c=>{try{return c.json(await inspectOfferPage((await c.req.json()).pageUrl));}catch(e){return c.json({error:e.message},400);}});
app.post('/v1/delivery/preview',async c=>{try{return c.json(await auditOfferPreview(await c.req.json()));}catch(e){return c.json({error:e.message},400);}});
app.post(route,(c,next)=>paid(c,next),async c=>{try{return c.json(await makeReceipt(await auditDelivery(await c.req.json())));}catch(e){return c.json({error:e.message},400);}});
app.post('/v1/stripe-checkout',async c=>{try{return await createStripeCheckout(c.env,c.req.raw,await c.req.json());}catch(e){return c.json({error:e.message},400);}});
app.get('/v1/stripe-receipt',async c=>{try{return c.json(await retrieveStripeReceipt(c.env,c.req.query('session_id')));}catch(e){return c.json({error:e.message},400);}});
app.all('/mcp',async c=>{const server=createMcpServer(),transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});await server.connect(transport);return transport.handleRequest(c.req.raw);});
app.notFound(c=>c.json({error:'Not found'},404));
export default app;
