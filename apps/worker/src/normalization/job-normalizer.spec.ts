import {
  normalizeCanonicalUrl,
  normalizeComparisonText,
  normalizeRawJob,
} from './job-normalizer.js';

describe('job normalization', () => {
  it('removes HTML, trims whitespace, and lowercases comparison values', () => {
    const normalized = normalizeRawJob({
      sourceId: '8c52cb13-f1d5-493c-bd9a-826dfa64ffda',
      externalJobId: ' 101 ',
      title: '  Working Student Backend Engineer  ',
      companyName: ' Example GmbH ',
      locationText: ' Berlin   Germany ',
      descriptionHtml: '<p>Build&nbsp;<strong>APIs</strong>.</p><script>alert("x")</script>',
      descriptionText: null,
      salaryText: null,
      originalUrl: 'https://boards.greenhouse.io/example/jobs/101',
      canonicalUrl: 'https://boards.greenhouse.io/example/jobs/101',
      publishedAt: null,
      expiresAt: null,
      rawPayload: {},
    });

    expect(normalized.descriptionText).toBe('Build APIs.');
    expect(normalized.normalizedTitle).toBe('working student backend engineer');
    expect(normalized.normalizedCompanyName).toBe('example gmbh');
    expect(normalized.normalizedLocation).toBe('berlin germany');
    expect(normalized.employmentType).toBe('WORKING_STUDENT');
  });

  it('normalizes canonical URLs by stripping tracking parameters', () => {
    expect(
      normalizeCanonicalUrl(
        'https://boards.greenhouse.io/example/jobs/101?utm_source=linkedin&gh_src=abc&token=keep#section',
      ),
    ).toBe('https://boards.greenhouse.io/example/jobs/101?token=keep');
  });

  it('lowercases comparison text', () => {
    expect(normalizeComparisonText('  Senior   Backend Engineer  ')).toBe(
      'senior backend engineer',
    );
  });
});
