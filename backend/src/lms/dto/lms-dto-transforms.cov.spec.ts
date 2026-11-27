import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { defaultMetadataStorage as store } from 'class-transformer/cjs/storage';
import * as discussionUnlocking from './lms-discussion-unlocking.dto';
import * as forumTopic from './lms-forum-topic.dto';
import * as materialTransition from './lms-material-transition.dto';
import * as unlockingRead from './lms-unlocking-read.dto';
import * as offlineContent from './lms-offline-content.dto';
import * as materialsDetailed from './lms-materials-detailed.dto';
import * as forumLifecycle from './lms-forum-lifecycle.dto';
import * as discussionRead from './lms-discussion-read.dto';
import * as assignmentModel from './lms-assignment-model.dto';
import * as videoLessons from '../video/dto/lms-video-lessons.dto';
import * as videoParticipation from '../video-participation/lms-video-participation.dto';
import { LmsDiscussionForumCreateDto } from './create-forum.dto';

const modules = [
  discussionUnlocking,
  forumTopic,
  materialTransition,
  unlockingRead,
  offlineContent,
  materialsDetailed,
  forumLifecycle,
  discussionRead,
  assignmentModel,
  videoLessons,
  videoParticipation,
] as Record<string, unknown>[];

type Meta = {
  target: unknown;
  propertyName: string;
  typeFunction?: () => unknown;
  transformFn?: (p: unknown) => unknown;
};
const typeMetas = (): Map<unknown, Map<string, Meta>> =>
  (store as unknown as { _typeMetadatas: Map<unknown, Map<string, Meta>> })
    ._typeMetadatas;
const transformMetas = (): Map<unknown, Map<string, Meta[]>> =>
  (
    store as unknown as {
      _transformMetadatas: Map<unknown, Map<string, Meta[]>>;
    }
  )._transformMetadatas;

describe('LMS DTO lazy type and transform declarations', () => {
  const classes = new Set(
    modules
      .flatMap((m) => Object.values(m))
      .filter((v) => typeof v === 'function'),
  );

  it('every @Type resolves to Number or a DTO class of an LMS module', () => {
    let seen = 0;
    for (const [target, props] of typeMetas()) {
      if (!classes.has(target)) continue;
      for (const [prop, meta] of props) {
        const resolved = meta.typeFunction!();
        expect(typeof resolved).toBe('function');
        expect(resolved === Number || classes.has(resolved)).toBe(true);
        seen += 1;
        expect(prop).toEqual(expect.any(String));
      }
    }
    expect(seen).toBeGreaterThan(8);
  });

  it('numeric query transforms coerce strings; list transform splits CSV', () => {
    for (const [target, props] of transformMetas()) {
      if (!classes.has(target)) continue;
      for (const [prop, metas] of props) {
        for (const m of metas) {
          const numeric = m.transformFn!({ value: '7', key: prop, obj: {} });
          const csv = m.transformFn!({
            value: 'h264,,vp9',
            key: prop,
            obj: {},
          });
          if (numeric === 7)
            expect(m.transformFn!({ value: '0', key: prop, obj: {} })).toBe(0);
          else expect(csv).toEqual(['h264', 'vp9']);
        }
      }
    }
    const q = plainToInstance(
      offlineContent.LmsOfflineRepresentationsQueryDto,
      { decoders: 'h264,vp9' },
    ) as unknown as Record<string, unknown>;
    expect(
      Object.values(q).some((v) => Array.isArray(v) && v.join() === 'h264,vp9'),
    ).toBe(true);
  });

  it('nested @Type instantiates LmsUnlockingEdgeDto elements', () => {
    const g = plainToInstance(discussionUnlocking.LmsUnlockingGraphDto, {
      base_version: '3',
      edges: [{ from: 1 }],
    } as never) as unknown as { edges: unknown[]; base_version: unknown };
    expect(g.edges[0]).toBeInstanceOf(discussionUnlocking.LmsUnlockingEdgeDto);
    expect(g.base_version).toBe(3);
  });
});

describe('LmsDiscussionForumCreateDto', () => {
  const uuid = '11111111-1111-4111-8111-111111111111';
  const check = async (o: object) =>
    (await validate(plainToInstance(LmsDiscussionForumCreateDto, o))).map(
      (e) => e.property,
    );

  it('accepts a minimal valid body and optional uuids', async () => {
    expect(await check({ title: 'T', class_id: uuid })).toEqual([]);
    expect(
      await check({
        title: 'T',
        class_id: uuid,
        description: 'd',
        course_id: uuid,
        subject_id: uuid,
      }),
    ).toEqual([]);
  });

  it('requires class_id as uuid and bounds title and description', async () => {
    expect(await check({ title: 'T' })).toContain('class_id');
    expect(await check({ title: 'T', class_id: 'nope' })).toContain('class_id');
    expect(await check({ title: 'x'.repeat(501), class_id: uuid })).toContain(
      'title',
    );
    expect(
      await check({
        title: 'T',
        class_id: uuid,
        description: 'x'.repeat(5001),
      }),
    ).toContain('description');
    expect(
      await check({ title: 'T', class_id: uuid, course_id: 'bad' }),
    ).toContain('course_id');
    expect(
      await check({ title: 'T', class_id: uuid, subject_id: 'bad' }),
    ).toContain('subject_id');
  });
});

describe('forum topic JSON byte bound', () => {
  it('reports the bound in the message and rejects oversize bodies', async () => {
    const dto = plainToInstance(forumTopic.LmsForumTopicCreateDto, {
      title: 'T',
      intent_id: 'abcdefgh',
      body: { t: 'x'.repeat(70 * 1024) },
    });
    const errs = await validate(dto);
    const msg = Object.values(
      errs.find((e) => e.property === 'body')?.constraints ?? {},
    ).join();
    expect(msg).toContain('document must serialize to at most 65536 bytes');
    const ok = await validate(
      plainToInstance(forumTopic.LmsForumTopicCreateDto, {
        title: 'T',
        intent_id: 'abcdefgh',
        body: { t: 'x' },
      }),
    );
    expect(ok).toEqual([]);
  });
});
