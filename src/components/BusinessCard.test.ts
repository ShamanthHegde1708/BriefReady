import { describe, expect, it } from 'vitest';
import { buildSinglePageImagePdf, buildVCardContent } from './BusinessCard';

describe('BusinessCard exports', () => {
  it('builds a spec-compliant single-page PDF with accurate xref offsets', () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0xff, 0xd9]);
    const pdf = buildSinglePageImagePdf(fakeJpeg, 1040, 600, 520, 300);
    const text = new TextDecoder('latin1').decode(pdf);

    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 520 300]');
    expect(text).toContain('/Filter /DCTDecode');
    expect(text).toContain(`/Length ${fakeJpeg.length}`);
    expect(text.endsWith('%%EOF\n')).toBe(true);

    const startxrefMatch = text.match(/startxref\n(\d+)\n%%EOF\n$/);
    expect(startxrefMatch).not.toBeNull();
    const xrefOffset = Number(startxrefMatch![1]);
    expect(text.slice(xrefOffset, xrefOffset + 4)).toBe('xref');

    const obj1Offset = text.indexOf('1 0 obj\n');
    expect(text).toContain(`${String(obj1Offset).padStart(10, '0')} 00000 n \n`);
  });

  it('omits the default BriefReady slogan and includes custom prompts in vCard output', () => {
    const vcfPlain = buildVCardContent({ name: 'Jordan Ellis', email: 'jordan@studio.com' }, null);
    expect(vcfPlain).not.toContain('Less guessing. Better beginnings.');

    const vcfCustom = buildVCardContent(
      {
        name: 'Jordan Ellis',
        email: 'jordan@studio.com',
        portfolio: 'https://jordan.design',
        portfolioName: 'Jordan Studio',
        cardPrompts: ['Product engineer', 'Book a 20-min call'],
      },
      'https://jordan.design',
    );
    expect(vcfCustom).not.toContain('Less guessing. Better beginnings.');
    expect(vcfCustom).toContain('Product engineer');
    expect(vcfCustom).toContain('Book a 20-min call');
  });
});
