import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { expect, it } from 'vitest';
it.skipIf(!process.env.TEST_DATABASE_URL)(
  'starter save returns one result for multiple issues, reorders, retries and rejects ordinary users',
  async () => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    await db.connect();
    try {
      await db.query('begin');
      await db.query(
        readFileSync(
          'supabase/migrations/20261214020000_starter_save_result.sql',
          'utf8',
        ),
      );
      const admin = randomUUID(),
        normal = randomUUID(),
        ids = Array.from({ length: 3 }, () => randomUUID());
      for (const uid of [admin, normal])
        await db.query('insert into auth.users(id) values($1)', [uid]);
      await db.query('insert into private.admin_members(user_id) values($1)', [
        admin,
      ]);
      await db.query(
        "insert into public.cases(id,description,improvement,status) select unnest($1::uuid[]),'Synthetic collection issue','Synthetic preference','published'",
        [ids],
      );
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [
        admin,
      ]);
      await db.query('set local role authenticated');
      let collection = (
        await db.query('select public.admin_starter_collection() as data')
      ).rows[0].data;
      for (const order of [ids, [...ids].reverse()]) {
        const entries = order.map((id) => ({ id, summary: null }));
        const result = await db.query(
          'select public.save_starter_collection($1,$2) as data',
          [collection.revision, JSON.stringify(entries)],
        );
        expect(result.rows).toHaveLength(1);
        expect(result.rows[0].data.saved).toBe(true);
        collection = (
          await db.query('select public.admin_starter_collection() as data')
        ).rows[0].data;
        expect(collection.items.map((i: any) => i.id)).toEqual(order);
        const retry = (
          await db.query(
            'select public.save_starter_collection($1,$2) as data',
            [collection.revision, JSON.stringify(entries)],
          )
        ).rows[0].data;
        expect(retry.revision).toBe(collection.revision);
      }
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [
        normal,
      ]);
      await db.query('savepoint denied');
      await expect(
        db.query("select public.save_starter_collection($1,'[]')", [
          collection.revision,
        ]),
      ).rejects.toMatchObject({ code: '42501' });
      await db.query('rollback to denied');
    } finally {
      await db.query('rollback');
      await db.end();
    }
  },
);
