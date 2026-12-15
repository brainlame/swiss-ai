import pg from 'pg';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { it, expect } from 'vitest';
it.skipIf(!process.env.TEST_DATABASE_URL)(
  'repairs the missing private writer without changing existing comments or granting direct access',
  async () => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    await db.connect();
    try {
      await db.query('begin');
      const uid = randomUUID(),
        issue = randomUUID(),
        comment = randomUUID();
      await db.query('insert into auth.users(id) values($1)', [uid]);
      await db.query(
        "insert into public.cases(id,description,improvement,status) values($1,'Synthetic repair issue','Keep context','published')",
        [issue],
      );
      await db.query(
        'drop function private.raw_post_case_comment(uuid,uuid,text,uuid,text)',
      );
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [
        uid,
      ]);
      await db.query('set local role authenticated');
      await db.query('savepoint missing');
      await expect(
        db.query(
          "select public.post_labeled_comment($1,$2,'Synthetic explanation',null,'mixed')",
          [issue, comment],
        ),
      ).rejects.toMatchObject({ code: '42883' });
      await db.query('rollback to missing');
      await db.query('reset role');
      await db.query(
        readFileSync(
          'supabase/migrations/20261214010000_repair_comment_writer.sql',
          'utf8',
        ),
      );
      await db.query('set local role authenticated');
      for (let i = 0; i < 2; i++)
        await db.query(
          "select public.post_labeled_comment($1,$2,'Synthetic explanation',null,'mixed')",
          [issue, comment],
        );
      const result = (
        await db.query('select public.get_comment($1) as item', [comment])
      ).rows[0].item;
      expect(result).toMatchObject({
        body: 'Synthetic explanation',
        author_vote: 0,
      });
      await db.query('savepoint direct');
      await expect(
        db.query(
          "select private.raw_post_case_comment($1,$2,'Forbidden',null,'general')",
          [issue, randomUUID()],
        ),
      ).rejects.toMatchObject({ code: '42501' });
      await db.query('rollback to direct');
    } finally {
      await db.query('rollback');
      await db.end();
    }
  },
);
