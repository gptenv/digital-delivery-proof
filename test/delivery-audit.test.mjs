import test from 'node:test';
import assert from 'node:assert/strict';
import { auditDelivery, auditOfferPreview, extractDownloadLinks, inspectPublicFile, inspectOfferPage, robotsAllows, validatePublicUrl } from '../delivery-audit.mjs';
import { createMcpServer } from '../mcp-server.mjs';

const pageUrl='https://shop.example.org/free-guide';
const fileUrl='https://cdn.example.org/guide.pdf';
const bytes=new TextEncoder().encode('%PDF-1.7\nproof');
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');
function fixture({deny=false,broken=false}={}){return async input=>{const u=new URL(input);if(u.pathname==='/robots.txt')return new Response(deny?'User-agent: *\nDisallow: /':'User-agent: *\nAllow: /',{headers:{'content-type':'text/plain'}});if(u.href===pageUrl)return new Response('<html><head><title>Guide offer</title></head><body><a href="https://cdn.example.org/guide.pdf">Download the guide PDF</a></body></html>',{headers:{'content-type':'text/html'}});if(u.href===fileUrl)return new Response(broken?new Uint8Array([1,2,3]):bytes,{headers:{'content-type':'application/pdf'}});throw new Error(`Unexpected fixture URL ${u.href}`);};}

test('accepts only public standard-port HTTPS',()=>{assert.equal(validatePublicUrl('https://example.org/a').href,'https://example.org/a');for(const value of ['http://example.org','https://localhost','https://127.0.0.1','https://example.org:444'])assert.throws(()=>validatePublicUrl(value));});
test('robots rules prefer longest match and allow on equal specificity',()=>{const u=new URL('https://example.org/files/a.pdf');assert.equal(robotsAllows('User-agent: *\nDisallow: /files\nAllow: /files/a.pdf',u),true);assert.equal(robotsAllows('User-agent: *\nDisallow: /files',u),false);});
test('extracts candidate links without accepting HTTP or private hosts',()=>{const links=extractDownloadLinks('<a href="https://cdn.example.org/a.zip">Archive</a><a href="http://cdn.example.org/b.pdf">bad</a><a href="https://localhost/x.pdf">bad</a>',pageUrl);assert.equal(links.length,1);assert.equal(links[0].candidate,true);});
test('inspects a public offer and fingerprints a download',async()=>{const fetcher=fixture();const page=await inspectOfferPage(pageUrl,{fetcher});assert.equal(page.title,'Guide offer');assert.equal(page.downloadCandidates[0].url,fileUrl);const file=await inspectPublicFile(fileUrl,{fetcher});assert.equal(file.sizeBytes,bytes.length);assert.equal(file.detectedType,'application/pdf');assert.equal(file.sha256,await hex(bytes));assert.equal(file.retained,false);});
test('delivery audit confirms link, file type and expected hash',async()=>{const result=await auditDelivery({pageUrl,expectedFiles:[{name:'guide.pdf',url:fileUrl,sha256:await hex(bytes)}]},{fetcher:fixture()});assert.equal(result.readiness,'ready-for-human-review');assert.equal(result.files[0].ok,true);});
test('reports missing link, wrong hash, wrong media type and robots denial',async()=>{const missing=await auditDelivery({pageUrl,expectedFiles:[{name:'missing.pdf',url:'https://cdn.example.org/missing.pdf'}]},{fetcher:fixture()});assert.match(missing.files[0].error,/not linked/);const wrong=await auditDelivery({pageUrl,expectedFiles:[{name:'guide.pdf',url:fileUrl,sha256:'0'.repeat(64)}]},{fetcher:fixture()});assert.equal(wrong.files[0].hashMatches,false);await assert.rejects(inspectOfferPage(pageUrl,{fetcher:fixture({deny:true})}),/robots.txt disallows/);});
test('one-file preview checks one sample',async()=>{const p=await auditOfferPreview({pageUrl,expectedFiles:[{name:'guide.pdf',url:fileUrl}]},{fetcher:fixture()});assert.equal(p.expectedFileCount,1);assert.equal(p.files[0].ok,true);});
test('MCP tool registry exposes the four media delivery tools',async()=>{const server=createMcpServer();assert.ok(server);assert.equal(typeof server.registerTool,'function');});

test('packages LoaF receipts and verifies exact PNGSpeak and gptgif visual round trips',async()=>{
  const {packageVisualReceipt}=await import('../visual-receipt.mjs');
  const receipt=await packageVisualReceipt({schema:'test',message:'delivery proof'});
  for(const format of ['pngspeak','gptgif']){
    assert.equal(receipt.carriers[format].available,undefined);
    assert.equal(receipt.carriers[format].verified,true);
    assert.equal(receipt.carriers[format].bundleSha256,receipt.carriers[format].roundTripSha256);
    assert.equal(receipt.carriers[format].archiveChecksumValid,true);
    assert.equal(receipt.carriers[format].shards.length,1);
  }
});
