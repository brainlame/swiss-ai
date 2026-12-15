import { loadOverview } from '#lib/server/issue-overview-load.js';
import type { PageServerLoad } from './$types';
export const load = (event: Parameters<PageServerLoad>[0]) =>
  loadOverview(event);
