import {
  type DailyCheckin,
  type DailyHabitTag,
  type EjaculationRecord,
  type HealthRecord,
  type HydrationRecord,
  type UrinationRecord,
  type UrineColorLevel,
} from '../types/health';
import { combineDateKeyAndTime, toLocalDateKey } from './date';

export function generateSampleRecords(now: Date = new Date()): HealthRecord[] {
  const records: HealthRecord[] = [];
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let seq = 1;
  const nextId = (prefix: string) => `demo-${prefix}-${seq++}`;
  const createdIso = now.toISOString();

  // Leave day offsets 4, 11, 18 empty to demonstrate missing-data handling
  const missingOffsets = new Set([4, 11, 18]);

  for (let offset = 23; offset >= 0; offset -= 1) {
    if (missingOffsets.has(offset)) continue;
    const dt = new Date(base);
    dt.setDate(base.getDate() - offset);
    const dateKey = toLocalDateKey(dt);

    const waterSchedule: Array<{ time: string; ml: number; drink: HydrationRecord['drinkType'] }> = [
      { time: '08:15', ml: 300, drink: 'water' },
      { time: '10:40', ml: 350, drink: offset % 3 === 0 ? 'coffee' : 'tea' },
      { time: '13:30', ml: 400, drink: 'water' },
      { time: '16:20', ml: 350, drink: 'water' },
      { time: '19:45', ml: offset % 4 === 0 ? 500 : 300, drink: 'water' },
    ];
    if (offset % 2 === 0) {
      waterSchedule.push({ time: '21:10', ml: 250, drink: 'water' });
    }

    for (const w of waterSchedule) {
      records.push({
        id: nextId('hyd'),
        type: 'hydration',
        dateKey,
        timestamp: combineDateKeyAndTime(dateKey, w.time),
        amountMl: w.ml,
        drinkType: w.drink,
        createdAt: createdIso,
        updatedAt: createdIso,
      });
    }

    const urinTimes = ['07:30', '11:00', '14:20', '17:50', '21:30'];
    if (offset % 3 === 0) {
      urinTimes.push('03:15');
    }

    urinTimes.forEach((time, idx) => {
      const isNight = time === '03:15';
      let color: UrineColorLevel = 'pale_straw';
      if (idx === 0) color = 'yellow';
      else if (offset % 5 === 0 && idx === 2) color = 'amber';
      else if (idx % 2 === 0) color = 'light_yellow';

      const rec: UrinationRecord = {
        id: nextId('uri'),
        type: 'urination',
        dateKey,
        timestamp: combineDateKeyAndTime(dateKey, time),
        volumeMl: isNight ? 200 : idx === 0 ? 350 : 250,
        volumePreset: idx === 0 ? 'large' : 'medium',
        color,
        clarity: 'clear',
        foam: idx === 0 ? 'mild_transient' : 'none',
        isNocturia: isNight,
        symptoms: offset === 2 && idx === 3 ? ['urgency'] : [],
        note: offset === 0 && idx === 0 ? '晨起记录（示例数据）' : undefined,
        createdAt: createdIso,
        updatedAt: createdIso,
      };
      records.push(rec);
    });

    if ([22, 19, 15, 10, 6, 2].includes(offset)) {
      const ejac: EjaculationRecord = {
        id: nextId('eja'),
        type: 'ejaculation',
        dateKey,
        timestamp: combineDateKeyAndTime(dateKey, '22:40'),
        context: offset % 2 === 0 ? 'partner' : 'solo',
        symptoms: ['none'],
        createdAt: createdIso,
        updatedAt: createdIso,
      };
      records.push(ejac);
    }
  }

  return records;
}

export function generateSampleCheckins(now: Date = new Date()): DailyCheckin[] {
  const checkins: DailyCheckin[] = [];
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const missingOffsets = new Set([4, 11, 18]);
  const updatedAt = now.toISOString();

  for (let offset = 23; offset >= 0; offset -= 1) {
    if (missingOffsets.has(offset)) continue;
    const dt = new Date(base);
    dt.setDate(base.getDate() - offset);
    const dateKey = toLocalDateKey(dt);

    const habits: DailyHabitTag[] = [];
    if (offset % 3 === 0) habits.push('caffeine_late');
    if (offset % 4 === 0) habits.push('sedentary');
    if (offset % 5 === 0) habits.push('stay_up_late');
    if (offset % 2 === 1) habits.push('exercise');

    checkins.push({
      dateKey,
      energy: offset % 5 === 0 ? 'tired' : offset % 2 === 1 ? 'great' : 'good',
      sleep: offset % 3 === 0 ? 'light' : 'good',
      habits,
      morningErection: offset % 4 === 0 ? 'skip' : 'yes',
      updatedAt,
    });
  }

  return checkins;
}
