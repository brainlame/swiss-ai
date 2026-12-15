import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, it, expect, describe } from 'vitest';
describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'prototype database permissions and shared data',
  () => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    const a = randomUUID(),
      b = randomUUID(),
      issue = randomUUID(),
      hidden = randomUUID();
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
          `select public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) as result`,
          args,
        )
      ).rows[0].result;
    }
    async function denied(sql: string, args: unknown[] = []) {
      await db.query('savepoint denied');
      await expect(db.query(sql, args)).rejects.toBeTruthy();
      await db.query('rollback to denied');
    }
    beforeAll(async () => {
      await db.connect();
      await db.query('begin');
      for (const uid of [a, b])
        await db.query('insert into auth.users(id) values($1)', [uid]);
      await db.query(
        "insert into public.cases(id,description,improvement,status) values($1,'Synthetic description','Synthetic preference','published'),($2,'Hidden synthetic','Private','hidden')",
        [issue, hidden],
      );
      await role(a);
      await rpc('vote_case', [issue, 1]);
      for (let i = 0; i < 13; i++)
        await rpc('post_labeled_comment', [
          issue,
          randomUUID(),
          'Explanation ' + i,
          null,
          null,
        ]);
    });
    afterAll(async () => {
      await db.query('rollback');
      await db.end();
    });
    it('public P2 sees aggregates and five previews, normal detail stays masked, P3 has no thread', async () => {
      await role();
      const visible = await rpc('prototype_discussions', [[issue, hidden], 2]);
      expect(visible).toHaveLength(1);
      expect(visible[0]).toMatchObject({
        upvotes: 1,
        downvotes: 0,
        can_view_results: true,
        comment_count: 13,
      });
      expect(visible[0].preview).toHaveLength(5);
      const normal = (await rpc('case_discussions', [[issue]]))[0];
      expect(normal).toMatchObject({ upvotes: 0, can_view_results: false });
      const p3 = (await rpc('prototype_discussions', [[issue], 3]))[0];
      expect(p3).toMatchObject({ upvotes: 0, preview: [], root_count: 0 });
      expect(JSON.stringify(visible)).not.toMatch(/user_id|owner_id|email/);
    });
    it('pages the same chronological comments five at a time without duplicates', async () => {
      let cursor: any = null;
      const ids: string[] = [];
      let more = true;
      while (more) {
        const page = await rpc('prototype_comments', [
          issue,
          null,
          cursor?.created_at ?? null,
          cursor?.id ?? null,
        ]);
        expect(page.items.length).toBeLessThanOrEqual(5);
        ids.push(...page.items.map((c: any) => c.id));
        cursor = page.items.at(-1);
        more = page.has_more;
      }
      expect(ids).toHaveLength(13);
      expect(new Set(ids).size).toBe(13);
    });
    it('saves replaces clears only the current account preference and never changes votes', async () => {
      await role(a);
      await rpc('set_issue_interest', [issue, 'interested']);
      await rpc('set_issue_interest', [issue, 'interested']);
      expect(await rpc('issue_interests', [[issue]])).toEqual({
        [issue]: 'interested',
      });
      await role(b);
      expect(await rpc('issue_interests', [[issue]])).toEqual({});
      await rpc('set_issue_interest', [issue, 'not_interested']);
      await role(a);
      expect(await rpc('issue_interests', [[issue]])).toEqual({
        [issue]: 'interested',
      });
      await rpc('set_issue_interest', [issue, 'not_interested']);
      await rpc('set_issue_interest', [issue, null]);
      expect(await rpc('issue_interests', [[issue]])).toEqual({});
      expect((await rpc('case_discussions', [[issue]]))[0].my_vote).toBe(1);
      await denied('select * from private.issue_interests');
      await denied("select public.set_issue_interest($1,'invalid')", [issue]);
      await denied("select public.set_issue_interest($1,'interested')", [
        hidden,
      ]);
      await role();
      expect(await rpc('issue_interests', [[issue]])).toEqual({});
      await denied("select public.set_issue_interest($1,'interested')", [
        issue,
      ]);
    });
    it('issue deletion cascades preferences while leaving other accounts intact', async () => {
      await db.query('reset role');
      await db.query('delete from public.cases where id=$1', [issue]);
      expect(
        (
          await db.query(
            'select count(*) as n from private.issue_interests where case_id=$1',
            [issue],
          )
        ).rows[0].n,
      ).toBe('0');
      expect(
        (
          await db.query(
            'select count(*) as n from auth.users where id=any($1)',
            [[a, b]],
          )
        ).rows[0].n,
      ).toBe('2');
    });
  },
);
