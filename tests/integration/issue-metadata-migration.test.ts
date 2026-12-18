import { it, expect } from 'vitest';
import pg from 'pg';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

it.skipIf(!process.env.TEST_DATABASE_URL)(
  'backfills exact historical text, preserves metadata/modern text, and keeps legacy saves synchronized',
  async () => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    await db.connect();
    try {
      await db.query('begin');
      const owner = randomUUID(),
        old = randomUUID(),
        modern = randomUUID();
      await db.query('insert into auth.users(id) values($1)', [owner]);
      const transcript = JSON.stringify([
        { role: 'user', text: 'hello' },
        { role: 'assistant', text: 'Hello fixture' },
      ]);
      await db.query(
        "insert into public.cases(id,description,improvement,transcript,status,version) values($1,$2,$3,$4,'published',2)",
        [old, ' Description ', 'Preferred\nbehavior', transcript],
      );
      await db.query(
        "insert into public.cases(id,description,improvement,explanation,title,tags,status) values($1,'Old','Preference','','Saved title',array['Privacy'],'published')",
        [modern],
      );
      await db.query('insert into private.case_owners values($1,$2)', [
        old,
        owner,
      ]);
      const original = (
        await db.query(
          'select created_at,updated_at,version from public.cases where id=$1',
          [old],
        )
      ).rows[0];
      const migration = readFileSync(
        'supabase/migrations/20261217020000_saved_issue_metadata.sql',
        'utf8',
      )
        .replace(/^begin;$/gm, '')
        .replace(/^commit;$/gm, '');
      await db.query(migration);
      await db.query(migration);
      expect(
        (
          await db.query(
            'select explanation,description,improvement,created_at,updated_at,version from public.cases where id=$1',
            [old],
          )
        ).rows[0],
      ).toEqual({
        ...original,
        explanation: ' Description \nPreferred\nbehavior',
        description: ' Description ',
        improvement: 'Preferred\nbehavior',
      });
      expect(
        (
          await db.query(
            'select title,tags,explanation from public.cases where id=$1',
            [modern],
          )
        ).rows[0],
      ).toEqual({ title: 'Saved title', tags: ['Privacy'], explanation: '' });
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [
        owner,
      ]);
      await db.query('set local role authenticated');
      await db.query(
        "select public.save_case($1,2,null,'New description','New preference',$2,'bad')",
        [old, transcript],
      );
      expect(
        (
          await db.query('select explanation from public.cases where id=$1', [
            old,
          ])
        ).rows[0].explanation,
      ).toBe('New description\nNew preference');
    } finally {
      await db.query('rollback');
      await db.end();
    }
  },
);
