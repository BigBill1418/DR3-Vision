import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NoOpenPeriodPage } from './NoOpenPeriodPage';

describe('NoOpenPeriodPage (ADR-0019.8)', () => {
  it('says the calendar needs updating and who to contact, and offers no date to pick', () => {
    const html = renderToStaticMarkup(<NoOpenPeriodPage date="2026-12-22" />);
    expect(html).toContain('2026-12-22');
    expect(html).toContain('pay calendar needs to be updated');
    expect(html).toContain('Bill Barnard');
    expect(html).not.toMatch(/pick a date|date picker/i);
  });
});
