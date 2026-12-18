import { redirectRetiredPrototype } from '#lib/server/retired-prototype.js';
import type { PageServerLoad } from './$types';
export const load: PageServerLoad = ({ url }) => redirectRetiredPrototype(url);
