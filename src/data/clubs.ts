import type { Club, Recruitment } from '../types';
import { defaultForm, srsClubs } from './srsClubs';

type SeedClub = Omit<Club, 'recruitment'> & { recruitment: Omit<Recruitment, 'form'> & { form?: Recruitment['form'] } };

/** The five clubs named in the SRS (sample data). Clubs without their own form get the default one. */
export const seedClubs = (): Club[] =>
  (srsClubs() as SeedClub[]).map((c) => ({ ...c, recruitment: { ...c.recruitment, form: c.recruitment.form ?? defaultForm() } }));
