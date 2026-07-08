import type { Organisation } from '../../domain/organisation.js';

export interface OrganisationRepository {
  getById(orgId: string): Promise<Organisation | null>;
  save(organisation: Organisation): Promise<void>;
}
