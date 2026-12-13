import test from 'node:test';
import assert from 'node:assert/strict';
import { FirestoreClient } from '../worker.js';

class FilterMockFirestore {
  constructor(initialDocs = {}) {
    this.docs = new Map(Object.entries(initialDocs));
    this.lastQuery = null;
  }

  async getDocument(path) {
    return this.docs.get(path) ?? null;
  }

  async runQuery(collectionId, filters, limit) {
    this.lastQuery = { collectionId, filters, limit };
    const results = [];
    for (const [key, val] of this.docs.entries()) {
      if (key.startsWith(`${collectionId}/`)) {
        let match = true;
        if (filters && filters.length > 0) {
          for (const f of filters) {
            const fieldVal = val[f.field];
            if (f.op === 'IN' || f.op === 'ARRAY_CONTAINS_ANY') {
              const arrValue = Array.isArray(f.value) ? f.value : [f.value];
              if (Array.isArray(fieldVal)) {
                // field is array, check if any value in arrValue is in fieldVal
                match = arrValue.some(v => fieldVal.includes(v));
              } else {
                // field is scalar, check if fieldVal is in arrValue
                match = arrValue.includes(fieldVal);
              }
            } else if (f.op === 'NOT_IN') {
              const arrValue = Array.isArray(f.value) ? f.value : [f.value];
              match = !arrValue.includes(fieldVal);
            } else if (f.op === 'ARRAY_CONTAINS') {
              match = Array.isArray(fieldVal) && fieldVal.includes(f.value);
            } else {
              match = fieldVal === f.value;
            }
            if (!match) break;
          }
        }
        if (match) {
          results.push({ _id: key.slice(collectionId.length + 1), ...val });
        }
      }
    }
    return results.slice(0, limit);
  }

  async runOrQuery(collectionId, orFilters, limit) {
    this.lastQuery = { collectionId, orFilters, limit, type: 'runOrQuery' };
    const allResults = new Map();
    
    for (const filter of orFilters) {
      const results = await this.runQuery(collectionId, [filter], limit);
      for (const doc of results) {
        const id = doc._id || doc.id;
        if (id && !allResults.has(id)) {
          allResults.set(id, doc);
        }
      }
    }
    
    return Array.from(allResults.values()).slice(0, limit);
  }
}

test('Firestore: runQuery supports IN filter operator', async () => {
  const fs = new FilterMockFirestore({
    'institutes/inst_1': { instituteId: 'inst_1', planTier: 'smart199' },
    'institutes/inst_2': { instituteId: 'inst_2', planTier: 'core99' },
    'institutes/inst_3': { instituteId: 'inst_3', planTier: 'smart199' },
    'institutes/inst_4': { instituteId: 'inst_4', planTier: 'pro499' },
  });

  const results = await fs.runQuery('institutes', [{ field: 'planTier', op: 'IN', value: ['smart199', 'core99'] }], 10);
  assert.equal(results.length, 3);
  const planTiers = results.map(r => r.planTier).sort();
  assert.deepEqual(planTiers, ['core99', 'smart199', 'smart199']);
});

test('Firestore: runQuery supports NOT_IN filter operator', async () => {
  const fs = new FilterMockFirestore({
    'institutes/inst_1': { instituteId: 'inst_1', planTier: 'smart199' },
    'institutes/inst_2': { instituteId: 'inst_2', planTier: 'core99' },
    'institutes/inst_3': { instituteId: 'inst_3', planTier: 'smart199' },
    'institutes/inst_4': { instituteId: 'inst_4', planTier: 'pro499' },
  });

  const results = await fs.runQuery('institutes', [{ field: 'planTier', op: 'NOT_IN', value: ['smart199'] }], 10);
  assert.equal(results.length, 2);
  const planTiers = results.map(r => r.planTier).sort();
  assert.deepEqual(planTiers, ['core99', 'pro499']);
});

test('Firestore: runQuery supports ARRAY_CONTAINS filter operator', async () => {
  const fs = new FilterMockFirestore({
    'institutes/inst_1': { instituteId: 'inst_1', tags: ['premium', 'active'] },
    'institutes/inst_2': { instituteId: 'inst_2', tags: ['basic'] },
    'institutes/inst_3': { instituteId: 'inst_3', tags: ['premium', 'trial'] },
  });

  const results = await fs.runQuery('institutes', [{ field: 'tags', op: 'ARRAY_CONTAINS', value: 'premium' }], 10);
  assert.equal(results.length, 2);
  assert.ok(results.every(r => r.tags.includes('premium')));
});

test('Firestore: runQuery supports ARRAY_CONTAINS_ANY filter operator', async () => {
  const fs = new FilterMockFirestore({
    'institutes/inst_1': { instituteId: 'inst_1', tags: ['premium', 'active'] },
    'institutes/inst_2': { instituteId: 'inst_2', tags: ['basic'] },
    'institutes/inst_3': { instituteId: 'inst_3', tags: ['premium', 'trial'] },
    'institutes/inst_4': { instituteId: 'inst_4', tags: ['enterprise'] },
  });

  const results = await fs.runQuery('institutes', [{ field: 'tags', op: 'ARRAY_CONTAINS_ANY', value: ['premium', 'enterprise'] }], 10);
  assert.equal(results.length, 3);
  for (const r of results) {
    assert.ok(r.tags.some(t => ['premium', 'enterprise'].includes(t)));
  }
});

test('Firestore: runQuery combines IN with other filters using AND', async () => {
  const fs = new FilterMockFirestore({
    'institutes/inst_1': { instituteId: 'inst_1', planTier: 'smart199', status: 'active' },
    'institutes/inst_2': { instituteId: 'inst_2', planTier: 'core99', status: 'active' },
    'institutes/inst_3': { instituteId: 'inst_3', planTier: 'smart199', status: 'expired' },
    'institutes/inst_4': { instituteId: 'inst_4', planTier: 'pro499', status: 'active' },
  });

  const results = await fs.runQuery('institutes', [
    { field: 'planTier', op: 'IN', value: ['smart199', 'core99'] },
    { field: 'status', op: 'EQUAL', value: 'active' },
  ], 10);
  assert.equal(results.length, 2);
  assert.ok(results.every(r => r.status === 'active' && (r.planTier === 'smart199' || r.planTier === 'core99')));
});

test('Firestore: runOrQuery executes OR across fields and deduplicates', async () => {
  const fs = new FilterMockFirestore({
    'institutes/inst_1': { instituteId: 'inst_1', planTier: 'smart199', ownerTier: 'premium' },
    'institutes/inst_2': { instituteId: 'inst_2', planTier: 'core99', ownerTier: 'basic' },
    'institutes/inst_3': { instituteId: 'inst_3', planTier: 'smart199', ownerTier: 'premium' },
    'institutes/inst_4': { instituteId: 'inst_4', planTier: 'pro499', ownerTier: 'premium' },
  });

  const results = await fs.runOrQuery('institutes', [
    { field: 'planTier', op: 'IN', value: ['smart199'] },
    { field: 'ownerTier', op: 'IN', value: ['premium'] },
  ], 10);
  
  // Should match inst_1, inst_3 (smart199), inst_4 (premium), but inst_1 and inst_3 are already in premium
  // Total unique: inst_1, inst_2 (core99 not matched), inst_3, inst_4 = 3 (inst_2 doesn't match either)
  // Wait, inst_2 has planTier core99 and ownerTier basic - doesn't match either filter
  assert.equal(results.length, 3);
  const ids = results.map(r => r.instituteId).sort();
  assert.deepEqual(ids, ['inst_1', 'inst_3', 'inst_4']);
});