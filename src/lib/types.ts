export type Constitution = {
  number: number;
  text: string;
  is_sample: boolean;
  title?: string | null;
  preview?: string | null;
};
export type Screenshot = {
  storage_path: string;
  display_order: number;
  url: string;
};
export type CaseRecord = {
  id: string;
  author?: string;
  avatar_url?: string | null;
  constitution_number: number | null;
  title?: string;
  tags?: string[];
  explanation?: string | null;
  description: string;
  improvement: string;
  created_at: string;
  updated_at: string;
  status: string;
  version: number;
  transcript: import('#lib/chat-evidence.js').Transcript | null;
  is_sample: boolean;
  behavior: 'good' | 'bad' | null;
  chat_prompt: string | null;
  chat_response: string | null;
  screenshots: Screenshot[];
};
export const date = (value: string) =>
  new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(value));

export const behaviorLabel = (value: 'good' | 'bad' | null) =>
  value === 'good'
    ? 'Wanted behavior'
    : value === 'bad'
      ? 'Unwanted behavior'
      : 'Unclassified';

// Browse responses omit full evidence; include a proposal for useful case discussion.
export type CaseSummary = Pick<
  CaseRecord,
  | 'id'
  | 'author'
  | 'avatar_url'
  | 'constitution_number'
  | 'title'
  | 'tags'
  | 'explanation'
  | 'description'
  | 'improvement'
  | 'created_at'
  | 'updated_at'
  | 'status'
  | 'version'
  | 'behavior'
  | 'is_sample'
  | 'screenshots'
> & {
  discussion: import('#lib/discussion.js').Discussion | null;
  conversation_preview?: import('#lib/chat-evidence.js').Transcript;
  upvotes?: number;
  // Whether the signed-in viewer owns this issue (enables Edit/Delete in the card menu).
  owned?: boolean;
};
