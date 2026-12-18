import { redirect } from '@sveltejs/kit';
// Retired All Issues prototypes (P7 description heading; P8 Interested / Not
// interested, whose menu now sits on every card). Saved links land on
// Prototype 1 with their search, topic and sort, minus pagination cursors.
export function redirectRetiredPrototype(url: URL): never {
  const query = new URLSearchParams(url.search);
  for (const key of [
    'offset',
    'asof',
    'revision',
    'time',
    'cursor',
    'prototype',
  ])
    query.delete(key);
  redirect(308, '/issues' + (query.size ? '?' + query : ''));
}
