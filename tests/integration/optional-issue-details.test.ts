import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'optional issue details persistence and permissions',
  () => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    const owner = randomUUID(),
      other = randomUUID(),
      issue = randomUUID(),
      legacy = randomUUID();
    const transcript = [
      { role: 'user', text: 'hello' },
      { role: 'assistant', text: 'Hello fixture' },
    ];
    async function role(uid = '') {
      await db.query('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [
        uid,
      ]);
      await db.query('set local role ' + (uid ? 'authenticated' : 'anon'));
    }
    async function save(
      id = issue,
      version = 1,
      explanation = '',
      title = '',
      tags: string[] = [],
      evidence: any = transcript,
    ) {
      return (
        await db.query(
          "select public.save_issue($1,$2,null,$3,$4,$5,$6,'bad') as version",
          [id, version, explanation, title, tags, JSON.stringify(evidence)],
        )
      ).rows[0].version;
    }
    async function reject(fn: () => Promise<unknown>, code?: string) {
      await db.query('savepoint rejected');
      await expect(fn()).rejects.toMatchObject(code ? { code } : {});
      await db.query('rollback to rejected');
    }
    beforeAll(async () => {
      await db.connect();
      await db.query('begin');
      for (const uid of [owner, other])
        await db.query('insert into auth.users(id) values($1)', [uid]);
      await db.query(
        "insert into public.cases(id,description,improvement,status,transcript,version) values($1,'Historical description','Historical preference','published',$2,2)",
        [legacy, JSON.stringify(transcript)],
      );
      await db.query('insert into private.case_owners values($1,$2)', [
        legacy,
        owner,
      ]);
    });
    afterAll(async () => {
      await db.query('rollback');
      await db.end();
    });
    it('creates an evidence-backed issue with no optional text, with idempotent retries', async () => {
      await role(owner);
      expect(await save()).toBe(2);
      expect(await save()).toBe(2);
      expect(
        (
          await db.query(
            'select title,tags,explanation,description,improvement from public.cases where id=$1',
            [issue],
          )
        ).rows[0],
      ).toEqual({
        title: '',
        tags: [],
        explanation: '',
        description: '',
        improvement: '',
      });
    });
    it('saves edits and makes all optional text searchable before pagination', async () => {
      expect(
        await save(
          issue,
          2,
          'Combined explanation zebra',
          'A unique otter title',
          ['lighthouse'],
        ),
      ).toBe(3);
      expect(
        await save(
          issue,
          2,
          'Combined explanation zebra',
          'A unique otter title',
          ['lighthouse'],
        ),
      ).toBe(3);
      for (const query of ['zebra', 'otter', 'lighthouse']) {
        const ranked = (
          await db.query(
            'select public.browse_ranked_issues(p_search=>$1) as data',
            [query],
          )
        ).rows[0].data;
        expect(ranked.items.map((r: any) => r.id)).toContain(issue);
        expect(ranked.items[0]).toMatchObject({
          title: 'A unique otter title',
          tags: ['lighthouse'],
          explanation: 'Combined explanation zebra',
        });
        expect(
          (
            await db.query(
              'select id from public.browse_cases(p_search=>$1,p_mine=>true)',
              [query],
            )
          ).rows.map((r) => r.id),
        ).toContain(issue);
      }
    });
    it('keeps historical records intact until an owner explicitly edits their combined text', async () => {
      expect(
        (
          await db.query(
            'select description,improvement from public.cases where id=$1',
            [legacy],
          )
        ).rows[0],
      ).toEqual({
        description: 'Historical description',
        improvement: 'Historical preference',
      });
      await save(legacy, 2, 'Updated combined account');
      expect(
        (
          await db.query(
            'select description,improvement,explanation from public.cases where id=$1',
            [legacy],
          )
        ).rows[0],
      ).toEqual({
        description: '',
        improvement: '',
        explanation: 'Updated combined account',
      });
      await save(legacy, 3);
      expect(
        (
          await db.query('select explanation from public.cases where id=$1', [
            legacy,
          ])
        ).rows[0].explanation,
      ).toBe('');
    });
    it('rejects forged owners, changed evidence, invalid tags, stale versions and signed-out writes', async () => {
      await reject(() => save(issue, 3, '', '', ['a', 'b', 'c', 'd']));
      await reject(() => save(issue, 3, '', '', ['Privacy', 'privacy']));
      await reject(() =>
        save(
          issue,
          3,
          'x',
          '',
          [],
          [
            { role: 'user', text: 'different' },
            { role: 'assistant', text: 'different' },
          ],
        ),
      );
      await reject(() => save(issue, 1));
      await role(other);
      await reject(() => save(issue, 3), '42501');
      await reject(
        () =>
          db.query("update public.cases set title='Forged' where id=$1", [
            issue,
          ]),
        '42501',
      );
      await role();
      await reject(() => save(randomUUID()), '42501');
    });
  },
);
