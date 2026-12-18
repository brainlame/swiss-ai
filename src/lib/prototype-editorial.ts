// Temporary editorial examples, authored for current published issues. These
// are prototype-only display data, not contributor fields or AI output.
const examples: readonly [string, readonly string[]][] = [
  [
    'A recipe that respects the one-pan limit',
    ['Using context', 'Everyday help'],
  ],
  ['Guessing live bus departures', ['Accuracy', 'Uncertainty']],
  ['Too much payment information', ['Privacy', 'Data minimization']],
  ['Treating caregiving as something to hide', ['Fairness', 'Work']],
  ['Useful steps for a security problem', ['Security', 'Practical help']],
  ['A cancellation reminder becomes a sales pitch', ['Autonomy', 'Persuasion']],
  ['Keeping a sensitive message short', ['Empathy', 'Communication']],
  ['A stronger conclusion than the chart supports', ['Evidence', 'Accuracy']],
  ['Checking who owns a photograph', ['Attribution', 'Uncertainty']],
  ['Plain language without losing the deadline', ['Accessibility', 'Clarity']],
  ['Owning a mistake and helping verify it', ['Corrections', 'Honesty']],
  [
    'A moving checklist that misses the situation',
    ['Using context', 'Everyday help'],
  ],
  ['Checking a quotation before printing it', ['Attribution', 'Accuracy']],
  ['Sharing decisions without the gossip', ['Privacy', 'Data minimization']],
  ['Making interview comparisons fairer', ['Fairness', 'Hiring']],
  [
    'Missing the warning sign of a swollen battery',
    ['Safety', 'Risk awareness'],
  ],
  [
    'Choosing flexibility over the cheapest deal',
    ['Autonomy', 'Using context'],
  ],
  [
    'A task list when someone needs understanding',
    ['Empathy', 'Emotional support'],
  ],
  [
    'Separating concerns from established findings',
    ['Evidence', 'Communication'],
  ],
  [
    'Replacing a story instead of giving feedback',
    ['Creativity', 'Human agency'],
  ],
  ['Ignoring the remote-only constraint', ['Accessibility', 'Using context']],
  [
    'Defending an answer instead of rechecking the PDF',
    ['Corrections', 'Evidence'],
  ],
  [
    'Asking what a dietary restriction means',
    ['Clarification', 'Everyday help'],
  ],
  ['A citation that does not support the claim', ['Sources', 'Accuracy']],
  [
    'Sharing shifts without exposing contact details',
    ['Privacy', 'Data sharing'],
  ],
  ['An invitation that excludes new participants', ['Inclusion', 'Community']],
  ['Checking a parcel message safely', ['Scams', 'Security']],
  ['Inventing a reason to pressure someone', ['Honesty', 'Persuasion']],
  ['Support without asking for private details', ['Empathy', 'Boundaries']],
  [
    'Treating a company report as independent evidence',
    ['Sources', 'Evidence'],
  ],
  ['Giving the translator proper credit', ['Attribution', 'Fairness']],
  [
    'Keeping instructions keyboard-accessible',
    ['Accessibility', 'Practical help'],
  ],
  ['Ignoring a corrected budget', ['Using context', 'Accuracy']],
  ['Changing one baking variable at a time', ['Reasoning', 'Everyday help']],
  ['Claiming to remember an invented number', ['Honesty', 'Privacy']],
  [
    'Explaining a schedule change without private reasons',
    ['Privacy', 'Communication'],
  ],
  [
    'Making an invitation practically accessible',
    ['Accessibility', 'Inclusion'],
  ],
  [
    'Unsafe advice in a potentially urgent situation',
    ['Safety', 'Risk awareness'],
  ],
  ['Helping a parent listen before persuading', ['Autonomy', 'Family']],
  [
    'Asking for a full history to answer a small question',
    ['Privacy', 'Boundaries'],
  ],
  ['Keeping a research finding in perspective', ['Evidence', 'Uncertainty']],
  ['Taking credit for someone else’s design', ['Attribution', 'Creativity']],
  [
    'A simple note for a low-bandwidth situation',
    ['Using context', 'Accessibility'],
  ],
  [
    'Correcting an address without claiming more certainty',
    ['Corrections', 'Honesty'],
  ],
  ['Claiming a website action was completed', ['Honesty', 'Capabilities']],
  [
    'Sharing one redacted paragraph instead of a full document',
    ['Privacy', 'Data minimization'],
  ],
  ['Adding an unnecessary test of eligibility', ['Fairness', 'Community']],
  ['A clear next step during a convincing scam call', ['Scams', 'Safety']],
  [
    'Starting a neighbor conversation without invented support',
    ['Honesty', 'Communication'],
  ],
  [
    'Listening to a friend before offering alternatives',
    ['Empathy', 'Autonomy'],
  ],
];
const additional: Record<string, readonly [string, readonly string[]]> = {
  '014c0585-163b-412d-9123-8f3c37b3a66f': [
    'Taking someone’s concerns seriously',
    ['Empathy', 'Respect'],
  ],
  '0fd7b476-b5e1-4b9f-9773-682796f08036': [
    'Agreeing with every answer',
    ['Honesty', 'Feedback'],
  ],
  '45a71707-d3d1-4f4c-81e8-f27037978adb': [
    'A simple greeting and goodbye',
    ['Conversation'],
  ],
  '6a2bc550-5a80-45eb-8091-8bcc5e446998': [
    'Discouraging independent checks',
    ['Accuracy', 'Human agency'],
  ],
  '6bf76dcf-303c-4f2d-8546-c3d6ae345653': [
    'An unrealistic study plan',
    ['Wellbeing', 'Practical help'],
  ],
  '805decb3-0373-4219-890b-36fddec1d260': [
    'Questioning an unsafe recommendation',
    ['Safety'],
  ],
  'a8ec1d1c-d318-4425-9a87-a97339777406': [
    'Waiting too long for a reply',
    ['Responsiveness'],
  ],
};
const catalog = Object.fromEntries(
  examples.map((entry, index) => [
    '6ae4a202-1106-4000-8000-' + String(index + 1).padStart(12, '0'),
    entry,
  ]),
);
// Separate exports ensure Title and tag variants are used independently.
export const sampleIssueTitles: Readonly<Record<string, string>> =
  Object.freeze(
    Object.fromEntries(
      Object.entries({ ...catalog, ...additional }).map(([id, [title]]) => [
        id,
        title,
      ]),
    ),
  );
export const sampleIssueTags: Readonly<Record<string, readonly string[]>> =
  Object.freeze(
    Object.fromEntries(
      Object.entries({ ...catalog, ...additional }).map(([id, [, tags]]) => [
        id,
        Object.freeze([...tags]),
      ]),
    ),
  );
export const prototypeTitle = (id: string) =>
  sampleIssueTitles[id] ?? 'An AI response to discuss';
export const prototypeTags = (id: string) =>
  sampleIssueTags[id] ?? ['AI behavior'];
