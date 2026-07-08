import type { Organisation, OrganisationRepository } from '@sitelog/core';
import type { Firestore } from 'firebase-admin/firestore';
import { organisationDoc } from './collections.js';
import {
  organisationFromFirestore,
  organisationToFirestore,
  type FirestoreOrganisation,
} from './converters.js';

export class FirestoreOrganisationRepository implements OrganisationRepository {
  constructor(private readonly db: Firestore) {}

  async getById(orgId: string): Promise<Organisation | null> {
    const snap = await organisationDoc(this.db, orgId).get();
    if (!snap.exists) {
      return null;
    }
    return organisationFromFirestore(snap.data() as FirestoreOrganisation);
  }

  async save(organisation: Organisation): Promise<void> {
    await organisationDoc(this.db, organisation.id).set(organisationToFirestore(organisation));
  }
}
