import { encodeLoafBundle, encodeLoafVisualShards, decodeLoafVisualShards } from './binary-formats.mjs';

export async function packageVisualReceipt(report, { maxBytes = 32_000 } = {}) {
  const json = JSON.stringify(report, null, 2);
  if (new TextEncoder().encode(json).length > maxBytes) throw new Error(`Report exceeds the ${maxBytes}-byte limit.`);
  const loaf = await encodeLoafBundle([{ path: 'digital-delivery-proof/report.json', dataBase64: btoa(unescape(encodeURIComponent(json))) }]);
  const carriers = {};
  for (const format of ['pngspeak', 'gptgif']) {
    try {
      const encoded = await encodeLoafVisualShards(loaf.text, format);
      const decoded = await decodeLoafVisualShards(encoded.shards, format);
      if (decoded.content !== loaf.text || !decoded.archiveChecksumValid || decoded.bundleSha256 !== encoded.bundleSha256) {
        throw new Error('Visual carrier round-trip did not preserve the checksummed LoaF archive.');
      }
      carriers[format] = { ...encoded, verified: true, roundTripSha256: decoded.bundleSha256 };
    } catch (error) {
      carriers[format] = { available: false, verified: false, reason: String(error?.message || error).slice(0, 200) };
    }
  }
  return { loaf, carriers };
}
