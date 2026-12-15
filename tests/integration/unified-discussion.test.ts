import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'shared discussion and commenter alignment',
  () => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    const [a, b, reader, issue] = Array.from({ length: 4 }, () => randomUUID());
    const roots = Array.from({ length: 11 }, () => randomUUID());
    async function role(uid = '') {
      await db.query('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [
        uid,
      ]);
      await db.query('set local role ' + (uid ? 'authenticated' : 'anon'));
    }
    async function comments() {
      return (
        await db.query('select public.discussion_comments($1) as data', [issue])
      ).rows[0].data;
    }
    beforeAll(async () => {
      await db.connect();
      await db.query('begin');
      for (const uid of [a, b, reader])
        await db.query('insert into auth.users(id,email) values($1,$2)', [
          uid,
          uid + '@unified.invalid',
        ]);
      await db.query(
        "insert into private.profiles(user_id,first_name,last_name) values($1,'Jane','Citizen'),($2,'Alex','Doe'),($3,'Reader','Person')",
        [a, b, reader],
      );
      await db.query(
        "insert into public.cases(id,description,improvement,status) values($1,'Shared discussion fixture','Consider both views','published')",
        [issue],
      );
      await db.query('insert into private.case_owners values($1,$2)', [
        issue,
        a,
      ]);
      for (const [i, id] of roots.entries()) {
        await db.query(
          "insert into public.case_comments(id,case_id,stance,body,created_at) values($1,$2,$3,$4,'2026-01-01')",
          [
            id,
            issue,
            ['wanted', 'unwanted', 'general'][i % 3],
            'Shared root ' + i,
          ],
        );
        await db.query('insert into private.comment_owners values($1,$2)', [
          id,
          i % 2 ? a : b,
        ]);
      }
      await db.query(
        'insert into private.case_votes(case_id,user_id,value) values($1,$2,1),($1,$3,-1)',
        [issue, a, b],
      );
    });
    afterAll(async () => {
      try {
        await db.query('rollback');
      } finally {
        await db.end();
      }
    });
    it('merges every stored stance and exposes current comment alignment while masking aggregate counts', async () => {
      await role();
      const summary = (
        await db.query(
          'select public.case_discussions(array[$1::uuid]) as data',
          [issue],
        )
      ).rows[0].data[0];
      expect(summary).toMatchObject({
        comment_count: 11,
        root_count: 11,
        total_comments: 11,
        can_view_results: false,
        upvotes: 0,
        downvotes: 0,
      });
      expect(summary.preview).toHaveLength(2);
      expect(summary.threads.wanted.preview).toEqual([]);
      expect(summary.threads.unwanted.preview).toEqual([]);
      expect(
        (await comments()).items.every(
          (c: any) => c.author_vote === (c.author === 'JC' ? 1 : -1),
        ),
      ).toBe(true);
    });
    it('paginates all stances together with initials and current votes, without account IDs or names', async () => {
      await role(reader);
      await db.query('select public.vote_case($1,1::smallint)', [issue]);
      const first = await comments();
      expect(first.items).toHaveLength(10);
      expect(first.has_more).toBe(true);
      const cursor = first.items.at(-1);
      const rest = (
        await db.query(
          'select public.discussion_comments($1,null,$2,$3) as data',
          [issue, cursor.created_at, cursor.id],
        )
      ).rows[0].data;
      const all = [...first.items, ...rest.items];
      expect(new Set(all.map((c) => c.id)).size).toBe(11);
      expect(new Set(all.map((c) => c.author))).toEqual(new Set(['JC', 'AD']));
      expect(
        all.every((c) => c.author_vote === (c.author === 'JC' ? 1 : -1)),
      ).toBe(true);
      expect(JSON.stringify(all)).not.toMatch(
        /Jane|Citizen|Alex|user_id|@unified/,
      );
    });
    it('reflects switched/withdrawn votes instead of inferring alignment from comment stance', async () => {
      await role(a);
      await db.query('select public.vote_case($1,-1::smallint)', [issue]);
      await role();
      expect(
        (await comments()).items
          .filter((c: any) => c.author === 'JC')
          .every((c: any) => c.author_vote === -1),
      ).toBe(true);
      await role(a);
      await db.query('select public.vote_case($1,0::smallint)', [issue]);
      await role();
      expect(
        (await comments()).items
          .filter((c: any) => c.author === 'JC')
          .every((c: any) => c.author_vote === 0),
      ).toBe(true);
    });
    it('preserves replies to legacy wanted roots and idempotent posting through the shared interface', async () => {
      const reply = randomUUID();
      await role(reader);
      await db.query(
        "select public.post_case_comment($1,$2,'A shared reply',$3,'general')",
        [issue, reply, roots[0]],
      );
      await db.query(
        "select public.post_case_comment($1,$2,'A shared reply',$3,'general')",
        [issue, reply, roots[0]],
      );
      const page = (
        await db.query('select public.discussion_comments($1,$2) as data', [
          issue,
          roots[0],
        ])
      ).rows[0].data;
      expect(page.items).toHaveLength(1);
      expect(page.items[0]).toMatchObject({
        id: reply,
        author: 'RP',
        author_vote: 1,
        body: 'A shared reply',
      });
    });
    it('updates all roots and replies for anonymous readers when their author switches or withdraws a ballot', async () => {
      const reply = randomUUID();
      await role(a);
      // Legacy labels cannot override the public, vote-derived alignment.
      await db.query(
        "select public.post_labeled_comment($1,$2,'A new explanation',$3,'mixed')",
        [issue, reply, roots[0]],
      );
      for (const value of [1, -1, 0]) {
        await role(a);
        await db.query('select public.vote_case($1,$2::smallint)', [
          issue,
          value,
        ]);
        await role();
        const rootsPage = await comments();
        const repliesPage = (
          await db.query('select public.discussion_comments($1,$2) as data', [
            issue,
            roots[0],
          ])
        ).rows[0].data;
        const own = [...rootsPage.items, ...repliesPage.items].filter(
          (c) => c.author === 'JC',
        );
        expect(own.length).toBeGreaterThan(1);
        expect(own.every((c) => c.author_vote === value)).toBe(true);
        expect(own.every((c) => !('label' in c))).toBe(true);
        expect(
          repliesPage.items.find((c: { id: string }) => c.id === reply)
            .author_vote,
        ).toBe(value);
        const summary = (
          await db.query(
            'select public.case_discussions(array[$1::uuid]) as data',
            [issue],
          )
        ).rows[0].data[0];
        expect(summary).toMatchObject({
          can_view_results: false,
          upvotes: 0,
          downvotes: 0,
        });
        expect(JSON.stringify([rootsPage, repliesPage])).not.toMatch(
          /user_id|owner_id|@unified|Jane|Citizen/,
        );
      }
    });
  },
);
