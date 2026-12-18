export type IssuePrototype = 1 | 2 | 3 | 4 | 5 | 6;

// What an issue card shows. Each prototype is one IssueCard, so a new
// prototype is usually just a new entry in prototypeOptions.
//   conversation:  'none'      no conversation preview
//                  'shown'     the last attached exchange, always visible
//                  'expanded'  the last exchange in a toggle, open at first
//                  'collapsed' the last exchange in a toggle, closed at first
//   participation: 'none'      no voting on the card
//                  'vote'      vote buttons only
//                  'personal'  vote, then the viewer's own comments
//                  'public'    vote plus the shared comment thread
// On every card, vote totals stay hidden until the viewer has voted.
export type CardParticipation = 'none' | 'vote' | 'personal' | 'public';
export type CardConversation = 'none' | 'shown' | 'expanded' | 'collapsed';
export type IssueCard = {
  heading: 'title' | 'explanation' | null;
  tags: boolean;
  description: boolean;
  conversation: CardConversation;
  participation: CardParticipation;
};
const card = (details: Partial<IssueCard>): IssueCard => ({
  heading: null,
  tags: false,
  description: false,
  conversation: 'none',
  participation: 'none',
  ...details,
});
export const prototypeOptions: readonly {
  id: IssuePrototype;
  label: string;
  card: IssueCard;
}[] = [
  {
    id: 1,
    label: 'Title, tags and conversation',
    card: card({
      heading: 'title',
      tags: true,
      conversation: 'shown',
      participation: 'personal',
    }),
  },
  {
    id: 2,
    label: 'Title and collapsible conversation',
    card: card({
      heading: 'title',
      conversation: 'expanded',
      participation: 'personal',
    }),
  },
  {
    id: 3,
    label: 'Title, description and vote',
    card: card({
      heading: 'title',
      description: true,
      conversation: 'collapsed',
      participation: 'vote',
    }),
  },
  {
    id: 4,
    label: 'Title, tags, description and vote',
    card: card({
      heading: 'title',
      tags: true,
      description: true,
      participation: 'vote',
    }),
  },
  { id: 5, label: 'Title only', card: card({ heading: 'title' }) },
  {
    id: 6,
    label: 'Full participation',
    card: card({
      heading: 'title',
      tags: true,
      description: true,
      participation: 'public',
    }),
  },
];
// My Issues keeps its compact layout: the explanation as the heading.
export const myIssuesCard = card({ heading: 'explanation' });
export function cardFor(prototype: IssuePrototype): IssueCard {
  return prototypeOptions[prototype - 1].card;
}
// The prototype_discussions SQL variant a card needs: 2 returns public totals
// and shared comments; 3 returns the viewer's ballot and own comments only.
export function discussionVariant(card: IssueCard): 2 | 3 | null {
  return card.participation === 'public'
    ? 2
    : card.participation === 'none'
      ? null
      : 3;
}
export function parsePrototype(value: unknown): IssuePrototype | null {
  return typeof value === 'string' && /^[1-6]$/.test(value)
    ? (Number(value) as IssuePrototype)
    : null;
}
export function prototypePath(prototype: IssuePrototype): string {
  return prototype === 1 ? '/issues' : '/issues/p' + prototype;
}
export function prototypeFor(path: string): IssuePrototype {
  return Number(/^\/issues\/p([2-6])$/.exec(path)?.[1] ?? 1) as IssuePrototype;
}
export function overviewReturn(value: unknown): string {
  if (typeof value !== 'string' || /[\\\r\n]/.test(value)) return '/issues';
  try {
    const url = new URL(value, 'https://local.invalid');
    if (
      url.origin !== 'https://local.invalid' ||
      !/^\/(issues(?:\/p[2-6])?|my-issues)$/.test(url.pathname) ||
      !value.startsWith('/')
    )
      return '/issues';
    return url.pathname + url.search;
  } catch {
    return '/issues';
  }
}
