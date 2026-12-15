import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import { readSnapshot } from '../../scripts/topic-synthesis.ts';

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'shared participation foundation / direct database boundaries',
  () => {
    const db = new pg.Client({
      connectionString: process.env.TEST_DATABASE_URL,
    });
    const imagePath = randomUUID() + '/' + randomUUID() + '.png';
    const [admin, owner, other, a, b, root] = Array.from({ length: 6 }, () =>
      randomUUID(),
    );
    async function role(uid = '') {
      await db.query('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [
        uid,
      ]);
      await db.query('set local role ' + (uid ? 'authenticated' : 'anon'));
    }
    async function rpc(name: string, args: unknown[] = []) {
      return (
        await db.query(
          `select public.${name}(${args.map((_, i) => '$' + (i + 1)).join(',')}) as data`,
          args,
        )
      ).rows[0]?.data;
    }
    async function denied(sql: string, args: unknown[] = []) {
      await db.query('savepoint denied');
      try {
        await expect(db.query(sql, args)).rejects.toBeDefined();
      } finally {
        await db.query('rollback to denied');
      }
    }
    beforeAll(async () => {
      await db.connect();
      await db.query('begin');
      for (const id of [admin, owner, other])
        await db.query('insert into auth.users(id,email) values($1,$2)', [
          id,
          id + '@foundation.invalid',
        ]);
      await db.query('insert into private.admin_members(user_id) values($1)', [
        admin,
      ]);
      await db.query(
        "insert into public.cases(id,description,improvement,status,behavior,transcript) values($1,'A real life situation','Keep the user in control','published','good',$3),($2,'Another situation','Explain the limits','published','bad',$3)",
        [
          a,
          b,
          JSON.stringify([
            { role: 'user', text: 'Synthetic private evidence' },
            { role: 'assistant', text: 'A test answer' },
          ]),
        ],
      );
      await db.query('insert into private.case_owners values($1,$2),($3,$2)', [
        a,
        owner,
        b,
      ]);
      await db.query(
        "insert into private.uploads(path,case_id,mime_type,byte_size) values($1,$2,'image/png',40)",
        [imagePath, a],
      );
      await db.query(
        "insert into storage.objects(bucket_id,name,metadata) values('screenshots',$1,$2)",
        [imagePath, JSON.stringify({ size: 40, mimetype: 'image/png' })],
      );
      await db.query(
        'insert into public.case_screenshots(case_id,storage_path,display_order) values($1,$2,0)',
        [a, imagePath],
      );
    });
    afterAll(async () => {
      await db.query('rollback');
      await db.end();
    });
    it('starts empty and rejects ordinary curation or membership writes', async () => {
      await role(owner);
      expect((await rpc('starter_collection')).items).toEqual([]);
      await denied("select public.curate_starters(1,'[]')");
      await denied('insert into private.admin_members(user_id) values($1)', [
        other,
      ]);
      await denied('select * from private.moderation_audit');
      await denied('select * from private.starter_presentations');
    });
    it('curates existing issues, order and separate editorial summaries with revision checks', async () => {
      await role(admin);
      let c = await rpc('starter_collection');
      const previous = c.revision;
      await rpc('curate_starters', [
        c.revision,
        JSON.stringify([
          { id: b, summary: 'An editorial introduction' },
          { id: a, summary: null },
        ]),
      ]);
      c = await rpc('starter_collection');
      expect(c.items.map((i: any) => i.id)).toEqual([b, a]);
      expect(c.items[0].summary).toBe('An editorial introduction');
      expect(c.revision).not.toBe(previous);
      await denied('select public.curate_starters($1,$2)', [previous, '[]']);
      await db.query('reset role');
      expect(
        (
          await db.query('select description from public.cases where id=$1', [
            b,
          ])
        ).rows[0].description,
      ).toBe('Another situation');
      await role(admin);
      await rpc('curate_starters', [
        c.revision,
        JSON.stringify([
          { id: a, summary: null },
          { id: b, summary: 'An editorial introduction' },
        ]),
      ]);
      expect(
        (await rpc('starter_collection')).items.map((i: any) => i.id),
      ).toEqual([a, b]);
    });
    it('records only presented IDs for a validated revision, once per account and revision', async () => {
      await role(owner);
      const c = await rpc('starter_collection');
      await rpc('record_starter_presentation', [c.revision, [a]]);
      await rpc('record_starter_presentation', [c.revision, [a, b]]);
      await rpc('record_starter_presentation', [c.revision, [a, b]]);
      await denied('select public.record_starter_presentation($1,$2)', [
        c.revision,
        [randomUUID()],
      ]);
      await db.query('reset role');
      const rows = (
        await db.query(
          'select * from private.starter_presentations where user_id=$1',
          [owner],
        )
      ).rows;
      expect(rows).toHaveLength(1);
      expect(rows[0].issue_ids).toEqual([a, b]);
    });
    it('allows an issue without an article and preserves immutable evidence on edits', async () => {
      await role(owner);
      const id = randomUUID(),
        transcript = JSON.stringify([
          { role: 'user', text: 'A greeting' },
          { role: 'assistant', text: 'Hello' },
        ]);
      await rpc('save_case', [
        id,
        1,
        null,
        'No article matches my concern',
        'Explain situational boundaries',
        transcript,
        'bad',
      ]);
      const row = (
        await db.query(
          'select constitution_number,transcript from public.cases where id=$1',
          [id],
        )
      ).rows[0];
      expect(row.constitution_number).toBeNull();
      expect(row.transcript).toHaveLength(2);
      await rpc('save_case', [
        id,
        2,
        null,
        'Edited context',
        'Respect the context',
        transcript,
        'good',
      ]);
      await denied(
        "select public.save_case($1,3,null,'Edited','Keep',$2,'good')",
        [
          id,
          JSON.stringify([
            { role: 'user', text: 'Changed' },
            { role: 'assistant', text: 'Changed' },
          ]),
        ],
      );
    });
    it('shows chronological comments with current votes while preserving historical labels privately', async () => {
      await role(owner);
      await rpc('post_labeled_comment', [
        a,
        root,
        'It depends on the situation',
        null,
        'mixed',
      ]);
      await rpc('post_labeled_comment', [
        a,
        root,
        'It depends on the situation',
        null,
        'mixed',
      ]);
      await rpc('vote_case', [a, 1]);
      await rpc('vote_case', [a, -1]);
      await role();
      let summary = (await rpc('case_discussions', [[a]]))[0];
      expect(summary.my_vote).toBe(0);
      expect(summary.upvotes).toBe(0);
      expect(summary.total_votes).toBe(1);
      expect(summary.preview[0]).toMatchObject({
        id: root,
        author_vote: -1,
        body: 'It depends on the situation',
      });
      const comments = await rpc('discussion_comments', [a]);
      expect(comments.items[0]).not.toHaveProperty('label');
      expect(comments.items[0].author_vote).toBe(-1);
      await db.query('reset role');
      expect(
        (
          await db.query('select label from public.case_comments where id=$1', [
            root,
          ])
        ).rows[0].label,
      ).toBe('mixed');
      await role();
      await denied('select * from public.case_comments');
      await role(other);
      const next = randomUUID();
      await rpc('post_labeled_comment', [
        a,
        next,
        'Wanted in this context',
        null,
        'wanted',
      ]);
      await role();
      const ordered = (await rpc('discussion_comments', [a])).items;
      expect(ordered.map((i: any) => i.id)).toEqual([root, next].sort());
      // Both inserts share this test transaction's now(); UUID is the stable ascending tie-breaker.
    });
    it('hides comment text at every public read boundary while preserving source and restoring it', async () => {
      await role(other);
      await denied(
        "select public.moderate_contribution('comment',$1,true,'No')",
        [root],
      );
      await role(admin);
      await denied(
        "select public.moderate_contribution('comment',$1,true,'  ')",
        [root],
      );
      await rpc('moderate_contribution', [
        'comment',
        root,
        true,
        'Synthetic internal reason',
      ]);
      const rows = await rpc('moderation_items', ['comment', true, 0]);
      expect(rows.items[0].body).toBe('It depends on the situation');
      expect(rows.items[0].audit[0].reason).toBe('Synthetic internal reason');
      await role();
      const comment = await rpc('get_comment', [root]);
      expect(comment).toMatchObject({
        body: '',
        is_hidden: true,
        author_vote: null,
      });
      expect(
        JSON.stringify(await rpc('discussion_comments', [a])),
      ).not.toContain('It depends on the situation');
      await denied('select public.moderation_items()');
      await role(admin);
      await rpc('moderate_contribution', ['comment', root, false, null]);
      await role();
      expect((await rpc('get_comment', [root])).body).toBe(
        'It depends on the situation',
      );
    });
    it('hides issues from owners, search, starters, overview, evidence and topic snapshots, then restores', async () => {
      await role(admin);
      await rpc('moderate_contribution', [
        'issue',
        a,
        true,
        'Synthetic issue reason',
      ]);
      const curated = await rpc('admin_starter_collection');
      expect(curated.items[0].status).toBe('hidden');
      await rpc('curate_starters', [
        curated.revision,
        JSON.stringify([
          { id: a, summary: 'A revised editorial introduction' },
          { id: b, summary: null },
        ]),
      ]);
      await role(owner);
      expect(
        (await db.query('select id from public.cases where id=$1', [a])).rows,
      ).toEqual([]);
      expect(
        (
          await db.query(
            'select id from public.browse_cases(p_mine=>true) where id=$1',
            [a],
          )
        ).rows,
      ).toEqual([]);
      expect(
        (await rpc('starter_collection')).items.map((i: any) => i.id),
      ).toEqual([b]);
      expect(
        (await rpc('browse_ranked_issues', ['A real life'])).items,
      ).toEqual([]);
      expect(await rpc('get_comment', [root])).toBeNull();
      expect(await rpc('can_read_image', [imagePath])).toBe(false);
      expect(
        (
          await db.query('select name from storage.objects where name=$1', [
            imagePath,
          ])
        ).rows,
      ).toEqual([]);
      expect(await rpc('case_discussions', [[a]])).toEqual([]);
      await denied('select public.vote_case($1,1::smallint)', [a]);
      await db.query('reset role');
      expect((await readSnapshot(db)).some((i) => i.id === a)).toBe(false);
      expect(
        (await db.query('select transcript from public.cases where id=$1', [a]))
          .rows[0].transcript[0].text,
      ).toBe('Synthetic private evidence');
      await role(admin);
      await rpc('moderate_contribution', ['issue', a, false, null]);
      await role();
      expect(
        (await rpc('starter_collection')).items.map((i: any) => i.id),
      ).toEqual([a, b]);
    });
    it('revocation takes effect immediately for moderation, curation and run history', async () => {
      await db.query('reset role');
      await db.query('delete from private.admin_members where user_id=$1', [
        admin,
      ]);
      await role(admin);
      expect(await rpc('is_admin')).toBe(false);
      await denied(
        "select public.moderate_contribution('issue',$1,true,'Reason')",
        [a],
      );
      await denied('select public.topic_run_status()');
      await denied('select public.admin_starter_collection()');
    });
  },
);
