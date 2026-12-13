import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllLocalData,
  deleteRecord,
  exportAllData,
  getAllCheckins,
  getAllRecords,
  hashPin,
  importDataFromJson,
  resetDbHandle,
  saveCheckin,
  saveRecord,
} from '../db/storage';
import { type UrinationRecord } from '../types/health';

describe('IndexedDB local storage & backup import/export', () => {
  beforeEach(async () => {
    resetDbHandle();
    await clearAllLocalData();
  });

  it('supports CRUD, JSON export/import round-trip, and clear all', async () => {
    const rec: UrinationRecord = {
      id: 'uri-test-1',
      type: 'urination',
      dateKey: '2026-12-13',
      timestamp: '2026-12-13T01:30:00.000Z',
      volumeMl: 250,
      color: 'pale_straw',
      clarity: 'clear',
      foam: 'none',
      isNocturia: false,
      symptoms: [],
      createdAt: '2026-12-13T01:30:00.000Z',
      updatedAt: '2026-12-13T01:30:00.000Z',
    };

    await saveRecord(rec);
    await saveCheckin({
      dateKey: '2026-12-13',
      energy: 'good',
      sleep: 'good',
      habits: ['exercise'],
      updatedAt: '2026-12-13T01:30:00.000Z',
    });
    expect((await getAllRecords()).length).toBe(1);
    expect((await getAllCheckins()).length).toBe(1);

    const exported = await exportAllData();
    expect(exported.schemaVersion).toBe('1.1.0');
    expect(exported.records.length).toBe(1);
    expect(exported.checkins?.length).toBe(1);

    await deleteRecord(rec.id);
    expect((await getAllRecords()).length).toBe(0);

    const imported = await importDataFromJson(JSON.stringify(exported), 'replace');
    expect(imported.importedCount).toBe(1);
    expect((await getAllRecords()).length).toBe(1);
    expect((await getAllCheckins()).length).toBe(1);

    await clearAllLocalData();
    expect((await getAllRecords()).length).toBe(0);
    expect((await getAllCheckins()).length).toBe(0);
  });

  it('hashes PIN deterministically without storing plaintext', async () => {
    const h1 = await hashPin('1234');
    const h2 = await hashPin('1234');
    expect(h1).toBe(h2);
    expect(h1).not.toContain('1234');
  });
});
