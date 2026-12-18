import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'personal comment prototypes and bounded evidence',
  () => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    const a = randomUUID(),
      b = randomUUID(),
      issue = randomUUID(),
      hidden = randomUUID();
    const transcript = [
      { role: 'user', text: 'First private fixture question' },
      { role: 'assistant', text: 'First fixture answer' },
      { role: 'user', text: 'Latest question' },
      { role: 'assistant', text: 'Latest answer' },
    ];
    async function role(uid = '') {
      await db.query('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [
        uid,
      ]);
      await db.query('set local role ' + (uid ? 'authenticated' : 'anon'));
    }
    async function rpc(name: string, args: unknown[]) {
      return (
        await db.query(
          `select public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) as data`,
          args,
        )
      ).rows[0].data;
    }
    beforeAll(async () => {
      await db.connect();
      await db.query('begin');
      for (const uid of [a, b])
        await db.query('insert into auth.users(id) values($1)', [uid]);
      await db.query(
        "insert into public.cases(id,description,improvement,status,transcript) values($1,'Synthetic comment issue','Prefer care','published',$2),($3,'Hidden fixture','Private','hidden',$2)",
        [issue, JSON.stringify(transcript), hidden],
      );
      await role(a);
      for (let i = 0; i < 12; i++)
        await rpc('post_labeled_comment', [
          issue,
          randomUUID(),
          'My explanation ' + i,
          null,
          null,
        ]);
      await role(b);
      const root = await rpc('post_labeled_comment', [
        issue,
        randomUUID(),
        'Another person’s explanation',
        null,
        null,
      ]);
      await role(a);
      await rpc('post_labeled_comment', [
        issue,
        randomUUID(),
        'My reply to another person',
        root,
        null,
      ]);
    });
    afterAll(async () => {
      await db.query('rollback');
      await db.end();
    });
    it('returns only own comments and replies with pagination, without other authors or aggregate results', async () => {
      for (const variant of [3, 6, 7, 8]) {
        const summary = (
          await rpc('prototype_discussions', [[issue], variant])
        )[0];
        expect(summary).toMatchObject({
          comment_count: 13,
          root_count: 13,
          upvotes: 0,
          downvotes: 0,
        });
        expect(summary.preview).toHaveLength(10);
        expect(JSON.stringify(summary)).not.toContain('Another person');
        expect(JSON.stringify(summary)).not.toMatch(/user_id|owner_id/);
      }
      const first = await rpc('prototype_my_comments', [issue]);
      const last = first.items.at(-1);
      const second = await rpc('prototype_my_comments', [
        issue,
        last.created_at,
        last.id,
      ]);
      expect(first.has_more).toBe(true);
      expect(second.has_more).toBe(false);
      expect(
        new Set([...first.items, ...second.items].map((c) => c.id)).size,
      ).toBe(13);
      expect(second.items.every((c: any) => c.reply_count === 0)).toBe(true);
      await role(b);
      expect((await rpc('prototype_my_comments', [issue])).items).toHaveLength(
        1,
      );
      await role();
      expect((await rpc('prototype_my_comments', [issue])).items).toEqual([]);
    });
    it('does not expose a hidden issue or download the full conversation, while shared discussion remains shared', async () => {
      const evidence = await rpc('prototype_evidence', [[issue, hidden]]);
      expect(evidence).toEqual([
        { case_id: issue, transcript: transcript.slice(-2) },
      ]);
      expect(JSON.stringify(evidence)).not.toContain('First private');
      expect((await rpc('case_discussions', [[issue]]))[0].comment_count).toBe(
        14,
      );
      await db.query('savepoint hidden');
      await expect(
        db.query('select public.prototype_my_comments($1)', [hidden]),
      ).rejects.toMatchObject({ code: 'P0002' });
      await db.query('rollback to hidden');
    });
  },
);
