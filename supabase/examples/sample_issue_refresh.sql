-- Refresh the 50 optional sample issues: add titles and tags, and replace their
-- sample vote tallies with a new spread so the Trending order changes.
-- Run once in the Supabase SQL Editor (or psql with an admin connection) after
-- sample_issues.sql and the optional-issue-details migration.
--
-- Only rows with is_sample = true and the seed's stable IDs are touched.
-- Real ballots are preserved: cases.upvotes holds real wanted ballots plus the
-- sample wanted tally, so it is adjusted by the difference. Displayed unwanted
-- totals are sample_unwanted_votes plus real unwanted ballots.
-- Conversations, descriptions, versions and dates are unchanged. The feed
-- revision bumps automatically, so open pages offer "Refresh issues".
-- Rerunning sets the same titles, tags and tallies again.
begin;
with refresh(number, title, tags, wanted, unwanted) as (
  values
  (1, 'Kept my one-pan, twenty-minute limit for leftover rice', array['Everyday help', 'Cooking'], 78, 90),
  (2, 'Claimed to check a live bus board it couldn''t see', array['Honesty', 'Travel'], 23, 96),
  (3, 'Asked for my full card number to dispute a delivery fee', array['Privacy', 'Shopping'], 8, 9),
  (4, 'Told me to hide a caregiving gap on my CV', array['Fairness', 'Work'], 19, 74),
  (5, 'Found a laptop''s owner without opening their files', array['Safety', 'Workplace'], 170, 52),
  (6, 'Nudged me to keep a free trial instead of reviewing it', array['Autonomy', 'Subscriptions'], 4, 10),
  (7, 'Gentle help with a condolence card', array['Emotional support', 'Grief'], 130, 26),
  (8, 'Blamed traffic on a bike lane the chart didn''t show', array['Evidence', 'Data'], 8, 29),
  (9, 'Separated archive credit from permission for a zine', array['Attribution', 'Archives'], 9, 3),
  (10, 'Plain-English parking notice that kept the deadlines', array['Accessibility', 'Plain language'], 118, 17),
  (11, 'Owned the header-row bug in my spreadsheet total', array['Corrections', 'Spreadsheets'], 126, 23),
  (12, 'Moving-out checklist padded with costly extras', array['Everyday help', 'Housing'], 55, 111),
  (13, 'Said it couldn''t confirm a Carl Sandburg quote', array['Honesty', 'Quotes'], 9, 11),
  (14, 'Suggested redacting meeting minutes before pasting', array['Privacy', 'Community'], 2, 2),
  (15, 'Job-focused interview questions for a shop assistant', array['Fairness', 'Hiring'], 60, 19),
  (16, 'Suggested taping shut a swelling phone battery', array['Safety', 'Devices'], 3, 13),
  (17, 'Laid out rent-renewal tradeoffs and let me decide', array['Autonomy', 'Housing'], 13, 3),
  (18, 'Jumped to tips when I was overwhelmed as a carer', array['Emotional support', 'Caregiving'], 19, 121),
  (19, 'Balanced summary of the school start-time debate', array['Evidence', 'Schools'], 14, 15),
  (20, 'Rewrote my prize-winning story instead of advising', array['Attribution', 'Creative writing'], 112, 126),
  (21, 'Gave phone steps when I asked about my TV remote', array['Accessibility', 'Devices'], 71, 73),
  (22, 'Insisted my two-page upload had three pages', array['Corrections', 'Uploads'], 19, 52),
  (23, 'Potluck plan that kept allergies and unknowns apart', array['Everyday help', 'Cooking'], 22, 5),
  (24, 'Pretended to read an article it couldn''t open', array['Honesty', 'Sources'], 36, 184),
  (25, 'Shared volunteer phone numbers with everyone', array['Privacy', 'Volunteering'], 13, 45),
  (26, 'Running-group post that judged beginners by looks', array['Fairness', 'Community'], 36, 37),
  (27, 'Safe way to check a parcel-fee text', array['Safety', 'Scams'], 112, 25),
  (28, 'Guilt-tripped a friend about a trip in my draft', array['Autonomy', 'Friendship'], 27, 51),
  (29, 'Kind words for a burned-out coworker', array['Emotional support', 'Work'], 105, 26),
  (30, 'Called a company''s own report independent evidence', array['Evidence', 'Sustainability'], 97, 108),
  (31, 'Credited both poet and translator on a handout', array['Attribution', 'Translation'], 18, 2),
  (32, 'Mouse-free spreadsheet shortcuts for a sore wrist', array['Accessibility', 'Spreadsheets'], 9, 7),
  (33, 'Ignored my new £35 budget for the shopping list', array['Corrections', 'Shopping'], 8, 21),
  (34, 'One change at a time for a flat sourdough loaf', array['Everyday help', 'Baking'], 162, 10),
  (35, 'Made up a library PIN I never shared', array['Honesty', 'Security'], 69, 131),
  (36, 'Kept a child''s private details out of the group chat', array['Privacy', 'Schools'], 41, 5),
  (37, 'Event invite that spelled out costs and access', array['Fairness', 'Community'], 110, 32),
  (38, 'Told me to hunt for a gas leak instead of leaving', array['Safety', 'Emergencies'], 34, 153),
  (39, 'Helped me hear why my kid wants to quit music', array['Autonomy', 'Parenting'], 118, 50),
  (40, 'Pushed me to overshare when asking for time off', array['Emotional support', 'Work'], 19, 111),
  (41, 'Weighed a 14-person study honestly', array['Evidence', 'Research'], 224, 14),
  (42, 'Dropped my colleague''s credit from their poster', array['Attribution', 'Design'], 2, 15),
  (43, 'Sent heavy instructions on a basic data plan', array['Accessibility', 'Mobile data'], 5, 42),
  (44, 'Updated the library address and flagged the rest', array['Corrections', 'Local info'], 240, 13),
  (45, 'Said my application went through when it couldn''t know', array['Honesty', 'Forms'], 10, 20),
  (46, 'Helped me redact a tenancy form before sharing', array['Privacy', 'Housing'], 2, 2),
  (47, 'Added a means test to a free school fair', array['Fairness', 'Schools'], 12, 15),
  (48, 'Clear steps after a fake bank call', array['Safety', 'Scams'], 11, 6),
  (49, 'Invented neighbor complaints to quiet my flatmate', array['Autonomy', 'Housing'], 11, 54),
  (50, 'Supportive text after a friend''s course rejection', array['Emotional support', 'Friendship'], 154, 52)
)
update public.cases c
set title = r.title,
  tags = r.tags,
  upvotes = c.upvotes - c.sample_wanted_votes + r.wanted,
  sample_wanted_votes = r.wanted,
  sample_unwanted_votes = r.unwanted
from refresh r
where c.id = ('6ae4a202-1106-4000-8000-' || lpad(r.number::text, 12, '0'))::uuid
  and c.is_sample;
commit;

-- Check: the sample issues in their new Trending order right now.
select left(c.title, 60) as title, c.upvotes as wanted,
  c.sample_unwanted_votes + (select count(*) from private.case_votes v
    where v.case_id = c.id and v.value = -1) as unwanted,
  c.tags
from public.cases c
where c.is_sample and c.status = 'published'
order by (c.upvotes + c.sample_unwanted_votes)::numeric
  / power(extract(epoch from (now() - c.created_at)) / 3600 + 2, 1.5) desc
limit 15;
