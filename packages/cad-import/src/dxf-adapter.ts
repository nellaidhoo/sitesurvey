import { type CadImportResult } from '@siteplan/domain';
import { type CadImporter, type CadImportOptions } from './types.js';
import { tokenizeDxf, parseDxfPairs } from './dxf-parser.js';

export class DxfAdapter implements CadImporter {
  readonly supportedFormats = ['.dxf', 'image/vnd.dxf'] as const;

  async import(
    content: string | ArrayBuffer,
    options?: CadImportOptions
  ): Promise<CadImportResult> {
    let text: string;
    let rawBytes: Uint8Array;

    if (typeof content === 'string') {
      text = content;
      rawBytes = new TextEncoder().encode(text);
    } else {
      rawBytes = new Uint8Array(content);
      text = new TextDecoder('utf-8', { fatal: false }).decode(rawBytes);
    }

    // Compute SHA-256 hash of raw file content to ensure source drawing immutability
    const hash = await computeSha256(rawBytes);

    // Tokenize ASCII DXF
    const pairs = tokenizeDxf(text);

    // Parse pairs into normalized entities and layers
    const parsed = parseDxfPairs(pairs, options?.overrideUnits, options?.customScaleFactor);

    return {
      units: parsed.units,
      extents: parsed.extents,
      layers: parsed.layers,
      entities: parsed.entities,
      warnings: parsed.warnings,
      sourceRef: hash,
      scaleFactorToMetres: parsed.scaleFactorToMetres,
    };
  }
}

async function computeSha256(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const copy = new Uint8Array(bytes);
    const hashBuffer = await crypto.subtle.digest('SHA-256', copy.buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Simple fallback hash for environments without Web Crypto
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]!;
    h = Math.imul(h, 0x01000193);
  }
  return `h_${(h >>> 0).toString(16)}`;
}
