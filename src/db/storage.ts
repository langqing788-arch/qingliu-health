import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  DEFAULT_GOALS,
  DEFAULT_SETTINGS,
  type DailyCheckin,
  type ExportPayloadV1,
  type HealthRecord,
  type RecordType,
  type UserGoals,
  type UserSettings,
} from '../types/health';

const DB_NAME = 'qingliu-men-health-db';
const DB_VERSION = 2;

interface HealthDB extends DBSchema {
  records: {
    key: string;
    value: HealthRecord;
    indexes: {
      'by-date': string;
      'by-type': RecordType;
      'by-timestamp': string;
    };
  };
  checkins: {
    key: string;
    value: DailyCheckin;
  };
  kv: {
    key: string;
    value: unknown;
  };
}

let dbPromise: Promise<IDBPDatabase<HealthDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<HealthDB>> {
  if (!dbPromise) {
    dbPromise = openDB<HealthDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('records')) {
          const store = db.createObjectStore('records', { keyPath: 'id' });
          store.createIndex('by-date', 'dateKey');
          store.createIndex('by-type', 'type');
          store.createIndex('by-timestamp', 'timestamp');
        }
        if (!db.objectStoreNames.contains('checkins')) {
          db.createObjectStore('checkins', { keyPath: 'dateKey' });
        }
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv');
        }
      },
    });
  }
  return dbPromise;
}

/** Reset cached DB handle (used in tests). */
export function resetDbHandle(): void {
  dbPromise = null;
}

export async function getAllRecords(): Promise<HealthRecord[]> {
  const db = await getDb();
  const list = await db.getAll('records');
  return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function saveRecord(record: HealthRecord): Promise<void> {
  const db = await getDb();
  await db.put('records', record);
}

export async function saveRecordsBatch(records: HealthRecord[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('records', 'readwrite');
  for (const r of records) {
    await tx.store.put(r);
  }
  await tx.done;
}

export async function deleteRecord(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('records', id);
}

export async function clearRecordsByType(type?: RecordType): Promise<void> {
  const db = await getDb();
  if (!type) {
    await db.clear('records');
    return;
  }
  const tx = db.transaction('records', 'readwrite');
  const index = tx.store.index('by-type');
  let cursor = await index.openCursor(type);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

export async function getAllCheckins(): Promise<DailyCheckin[]> {
  const db = await getDb();
  const list = await db.getAll('checkins');
  return list.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

export async function saveCheckin(checkin: DailyCheckin): Promise<void> {
  const db = await getDb();
  await db.put('checkins', checkin);
}

export async function saveCheckinsBatch(checkins: DailyCheckin[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('checkins', 'readwrite');
  for (const c of checkins) {
    await tx.store.put(c);
  }
  await tx.done;
}

export async function deleteCheckin(dateKey: string): Promise<void> {
  const db = await getDb();
  await db.delete('checkins', dateKey);
}

export async function getGoals(): Promise<UserGoals> {
  const db = await getDb();
  const saved = (await db.get('kv', 'goals')) as Partial<UserGoals> | undefined;
  return { ...DEFAULT_GOALS, ...(saved ?? {}) };
}

export async function saveGoals(goals: UserGoals): Promise<void> {
  const db = await getDb();
  await db.put('kv', goals, 'goals');
}

export async function getSettings(): Promise<UserSettings> {
  const db = await getDb();
  const saved = (await db.get('kv', 'settings')) as Partial<UserSettings> | undefined;
  return { ...DEFAULT_SETTINGS, ...(saved ?? {}) };
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  const db = await getDb();
  await db.put('kv', settings, 'settings');
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDb();
  await db.clear('records');
  await db.clear('checkins');
  await db.clear('kv');
}

export async function exportAllData(): Promise<ExportPayloadV1> {
  const [records, checkins, goals, settings] = await Promise.all([
    getAllRecords(),
    getAllCheckins(),
    getGoals(),
    getSettings(),
  ]);
  const { pinHash: _ignoredPin, ...safeSettings } = settings;
  return {
    schemaVersion: '1.1.0',
    app: 'men-urology-health-pwa',
    exportedAt: new Date().toISOString(),
    records,
    checkins,
    goals,
    settings: safeSettings,
  };
}

function isValidHealthRecord(item: unknown): item is HealthRecord {
  if (!item || typeof item !== 'object') return false;
  const r = item as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.timestamp !== 'string' || typeof r.dateKey !== 'string') {
    return false;
  }
  if (r.type === 'urination') {
    return typeof r.volumeMl === 'number' && typeof r.color === 'string' && Array.isArray(r.symptoms);
  }
  if (r.type === 'hydration') {
    return typeof r.amountMl === 'number' && typeof r.drinkType === 'string';
  }
  if (r.type === 'ejaculation') {
    return typeof r.context === 'string' && Array.isArray(r.symptoms);
  }
  return false;
}

function isValidCheckin(item: unknown): item is DailyCheckin {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return typeof c.dateKey === 'string' && Array.isArray(c.habits);
}

export async function importDataFromJson(
  rawText: string,
  mode: 'merge' | 'replace' = 'merge'
): Promise<{ importedCount: number; skippedCount: number }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('JSON 格式无效，请确认文件为本应用导出的备份文件。');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('备份文件结构无效。');
  }

  const obj = parsed as Partial<ExportPayloadV1>;
  if (!Array.isArray(obj.records)) {
    throw new Error('备份文件缺少 records 数组。');
  }

  const validRecords: HealthRecord[] = [];
  let skippedCount = 0;
  for (const item of obj.records) {
    if (isValidHealthRecord(item)) {
      validRecords.push(item);
    } else {
      skippedCount += 1;
    }
  }

  if (mode === 'replace') {
    await clearRecordsByType();
  }
  await saveRecordsBatch(validRecords);

  if (Array.isArray(obj.checkins)) {
    const validCheckins = obj.checkins.filter(isValidCheckin);
    await saveCheckinsBatch(validCheckins);
  }

  if (obj.goals && typeof obj.goals === 'object') {
    await saveGoals({ ...DEFAULT_GOALS, ...obj.goals });
  }
  if (obj.settings && typeof obj.settings === 'object') {
    const current = await getSettings();
    await saveSettings({
      ...current,
      ...obj.settings,
      pinHash: current.pinHash,
    });
  }

  return { importedCount: validRecords.length, skippedCount };
}

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`qingliu-pin-v1:${pin}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) {
    h ^= data[i];
    h = Math.imul(h, 16777619);
  }
  return `fallback-${(h >>> 0).toString(16)}`;
}
