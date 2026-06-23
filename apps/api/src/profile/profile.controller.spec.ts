import { ProfileDatabaseService } from '@job-matcher/database';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ProfileController } from './profile.controller.js';
import { ProfileService } from './profile.service.js';

jest.setTimeout(30000);

const validProfile = {
  displayName: 'Arafat Hossain',
  currentLocation: 'Siegen, Germany',
  totalYearsExperience: 5,
  germanLevel: 'A1',
  englishLevel: 'C1',
  workAuthorization: 'STUDENT_RESIDENCE',
  targetRoles: ['Backend Engineer'],
  preferredEmploymentTypes: ['WORKING_STUDENT'],
  preferredLocations: ['Germany'],
  preferredWorkplaceTypes: ['REMOTE'],
  minimumMatchScore: 60,
  germanFilterPreference: 'SHOW_WITH_WARNING',
  skills: [{ displayName: 'Node.js', level: 'ADVANCED', yearsExperience: 4, priority: 5 }],
};

const profileResponse = {
  id: '00000000-0000-0000-0000-000000000001',
  profileVersion: 1,
  ...validProfile,
  skills: [
    {
      id: '8c52cb13-f1d5-493c-bd9a-826dfa64ffda',
      displayName: 'Node.js',
      normalizedName: 'node.js',
      level: 'ADVANCED',
      yearsExperience: 4,
      priority: 5,
    },
  ],
  createdAt: '2026-06-19T08:00:00.000Z',
  updatedAt: '2026-06-19T10:00:00.000Z',
};

describe('ProfileController', () => {
  async function createApp(database: Partial<ProfileDatabaseService>): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProfileController],
      providers: [
        ProfileService,
        {
          provide: ProfileDatabaseService,
          useValue: database,
        },
      ],
    }).compile();

    const app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    return app;
  }

  it('returns 404 when no profile exists', async () => {
    const app = await createApp({ getProfile: jest.fn().mockResolvedValue(null) });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .get('/api/v1/profile')
      .expect(404)
      .expect((response) => {
        expect(response.body.errorCode).toBe('PROFILE_NOT_CONFIGURED');
      });

    await app.close();
  });

  it('creates the first profile with all required fields', async () => {
    const upsertProfile = jest.fn().mockResolvedValue(profileResponse);
    const app = await createApp({ upsertProfile });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .put('/api/v1/profile')
      .send(validProfile)
      .expect(200)
      .expect(profileResponse);

    expect(upsertProfile).toHaveBeenCalledWith(validProfile);
    await app.close();
  });

  it('rejects duplicate normalized skills', async () => {
    const upsertProfile = jest.fn();
    const app = await createApp({ upsertProfile });
    const server = app.getHttpServer() as Parameters<typeof request>[0];

    await request(server)
      .put('/api/v1/profile')
      .send({
        ...validProfile,
        skills: [
          { displayName: 'Node.js', level: 'ADVANCED', yearsExperience: 4, priority: 5 },
          { displayName: ' node.js ', level: 'INTERMEDIATE', yearsExperience: 2, priority: 3 },
        ],
      })
      .expect(422)
      .expect((response) => {
        expect(response.body.errorCode).toBe('VALIDATION_ERROR');
        expect(response.body.details).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              field: 'skills.1.displayName',
              message: 'Skill names must be unique after normalization.',
            }),
          ]),
        );
      });

    expect(upsertProfile).not.toHaveBeenCalled();
    await app.close();
  });
});
