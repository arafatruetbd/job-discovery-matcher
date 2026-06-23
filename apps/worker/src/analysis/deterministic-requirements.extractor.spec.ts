import { DeterministicRequirementsExtractor } from './deterministic-requirements.extractor.js';

const extractor = new DeterministicRequirementsExtractor();

function analyze(descriptionText: string) {
  return extractor.extract({
    jobId: 'job-1',
    title: 'Backend Engineer',
    descriptionText,
    employmentType: 'FULL_TIME',
    workplaceType: 'HYBRID',
  });
}

describe('DeterministicRequirementsExtractor', () => {
  it('detects German C1 required without AI', () => {
    const result = analyze('German C1 required. You will build APIs with TypeScript.');

    expect(result.germanRequirement).toBe('REQUIRED');
    expect(result.germanLevel).toBe('C1');
  });

  it('distinguishes no German required from optional German', () => {
    const notRequired = analyze('No German required. English is our company language.');
    const optional = analyze('German B1 optional, English required.');

    expect(notRequired.germanRequirement).toBe('NOT_MENTIONED');
    expect(notRequired.germanLevel).toBe('NONE');
    expect(optional.germanRequirement).toBe('OPTIONAL');
    expect(optional.germanLevel).toBe('B1');
  });

  it('extracts known technology keywords', () => {
    const result = analyze(
      'Must have TypeScript, NestJS, PostgreSQL and Docker. React is a nice to have.',
    );

    expect(result.requiredSkills).toEqual(
      expect.arrayContaining(['TypeScript', 'NestJS', 'PostgreSQL', 'Docker']),
    );
    expect(result.preferredSkills).toContain('React');
  });
});
