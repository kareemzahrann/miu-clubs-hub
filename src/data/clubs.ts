import type { Club, Recruitment } from '../types';

type SeedClub = Omit<Club, 'recruitment'> & { recruitment: Omit<Recruitment, 'form'> & { form?: Recruitment['form'] } };
import { PHOTOS, unsplash } from '../lib/images';
import { fromNow } from '../lib/utils';
import { defaultForm, srsClubs } from './srsClubs';

// Fictional sample clubs for the prototype. Names are illustrative and are
// not a claim that these are official MIU organizations.
/** Only the five clubs named in the SRS. Clubs without their own form get the default one. */
export const seedClubs = (): Club[] =>
  (srsClubs() as SeedClub[]).map((c) => ({ ...c, recruitment: { ...c.recruitment, form: c.recruitment.form ?? defaultForm() } }));
