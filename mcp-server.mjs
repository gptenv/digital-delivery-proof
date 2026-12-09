import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { auditDelivery, auditOfferPreview, inspectOfferPage, inspectPublicFile } from './delivery-audit.mjs';
import { encodeLoafBundle, encodeLoafVisualShards } from './binary-formats.mjs';

export function createMcpServer(){
 const server=new McpServer({name:'Digital Delivery Proof',version:'0.1.0'});
 server.registerTool('inspect_public_offer_page',{description:'Read a public offer page and list up to three likely downloadable files. Checks robots.txt; does not submit forms or make purchases.',inputSchema:{pageUrl:z.string().url()}},async({pageUrl})=>({content:[{type:'text',text:JSON.stringify(await inspectOfferPage(pageUrl))}]}));
 server.registerTool('preview_one_download_delivery',{description:'Free one-file trial: confirm that one expected public HTTPS download is linked from the offer page, read its bytes in memory, sniff its file type and compare an optional SHA-256.',inputSchema:{pageUrl:z.string().url(),expectedFiles:z.array(z.object({name:z.string().max(160),url:z.string().url(),sha256:z.string().regex(/^[a-fA-F0-9]{64}$/).optional()})).min(1).max(1)}},async input=>({content:[{type:'text',text:JSON.stringify(await auditOfferPreview(input))}]}));
 server.registerTool('inspect_public_download_file',{description:'Inspect one public HTTPS file by downloading it in memory within fixed limits; return size, media type and SHA-256. The file is not retained.',inputSchema:{fileUrl:z.string().url()}},async({fileUrl})=>({content:[{type:'text',text:JSON.stringify(await inspectPublicFile(fileUrl))}]}));
 server.registerTool('package_delivery_report_as_visual_receipt',{description:'Create a checksum-verified LoaF report with PNGSpeak and gptgif visual carriers from a completed audit report. In-memory packaging only.',inputSchema:{report:z.record(z.string(),z.unknown())}},async({report})=>{const json=JSON.stringify(report,null,2);if(new TextEncoder().encode(json).length>32000)throw new Error('Report exceeds 32 KB.');const loaf=await encodeLoafBundle([{path:'digital-delivery-proof/report.json',dataBase64:btoa(unescape(encodeURIComponent(json)))}]);const carriers={};for(const format of ['pngspeak','gptgif'])try{carriers[format]=await encodeLoafVisualShards(loaf.text,format);}catch(e){carriers[format]={available:false,reason:String(e?.message||e).slice(0,200)};}return {content:[{type:'text',text:JSON.stringify({loaf,carriers})}]};});
 return server;
}
