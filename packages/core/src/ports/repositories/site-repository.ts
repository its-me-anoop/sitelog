import type { Site } from '../../domain/site.js';

export interface SiteRepository {
  getById(orgId: string, siteId: string): Promise<Site | null>;
  listByOrg(orgId: string): Promise<Site[]>;
  save(site: Site): Promise<void>;
}
