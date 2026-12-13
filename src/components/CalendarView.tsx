import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  type DailyCheckin,
  type HealthRecord,
  type HydrationRecord,
  type RecordType,
  type UserGoals,
} from '../types/health';
import { isAlertEjaculation, isAlertUrination } from '../utils/analytics';
import { formatDateCN, getMonthCalendarCells, toLocalDateKey } from '../utils/date';
import { DailyCheckinCard } from './DailyCheckinCard';
import { RecordRow } from './RecordRow';

interface CalendarViewProps {
  records: HealthRecord[];
  checkins: DailyCheckin[];
  goals: UserGoals;
  privacyBlur: boolean;
  onSaveCheckin: (checkin: DailyCheckin) => Promise<void>;
  onOpenNewModal: (type: RecordType, dateKey: string) => void;
  onEditRecord: (record: HealthRecord) => void;
  onDeleteRecord: (record: HealthRecord) => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  records,
  checkins,
  goals,
  privacyBlur,
  onSaveCheckin,
  onOpenNewModal,
  onEditRecord,
  onDeleteRecord,
}) => {
  const today = new Date();
  const todayKey = toLocalDateKey(today);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const checkinMap = useMemo(() => new Map(checkins.map((c) => [c.dateKey, c])), [checkins]);

  const byDate = useMemo(() => {
    const map = new Map<
      string,
      {
        items: HealthRecord[];
        waterMl: number;
        hasHydration: boolean;
        hasUrination: boolean;
        hasEjaculation: boolean;
        hasAlert: boolean;
      }
    >();
    for (const r of records) {
      const entry = map.get(r.dateKey) ?? {
        items: [],
        waterMl: 0,
        hasHydration: false,
        hasUrination: false,
        hasEjaculation: false,
        hasAlert: false,
      };
      entry.items.push(r);
      if (r.type === 'hydration') {
        entry.hasHydration = true;
        entry.waterMl += (r as HydrationRecord).amountMl;
      }
      if (r.type === 'urination') {
        entry.hasUrination = true;
        if (isAlertUrination(r)) entry.hasAlert = true;
      }
      if (r.type === 'ejaculation') {
        entry.hasEjaculation = true;
        if (isAlertEjaculation(r)) entry.hasAlert = true;
      }
      map.set(r.dateKey, entry);
    }
    for (const entry of map.values()) {
      entry.items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    }
    return map;
  }, [records]);

  const cells = useMemo(() => getMonthCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);
  const selectedDayData = byDate.get(selectedDateKey);
  const selectedCheckin = checkinMap.get(selectedDateKey);

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">健康日历与补录</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            点选任意日期查看、补录、编辑或打卡；空白日标为“未记录”，不按 0 统计
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setViewYear(today.getFullYear());
            setViewMonth(today.getMonth());
            setSelectedDateKey(todayKey);
          }}
          className="glass-pill rounded-xl px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          回今天
        </button>
      </div>

      {/* Month Calendar Card (Meiyou-style tinted status cells) */}
      <div className="glass-card rounded-3xl p-4">
        <div className="mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="上个月"
            className="rounded-xl p-2 text-slate-600 hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {viewYear} 年 {viewMonth + 1} 月
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="下个月"
            className="rounded-xl p-2 text-slate-600 hover:bg-white/60 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-medium text-slate-400">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell, i) => {
            if (!cell.dateKey) {
              return <div key={`empty-${i}`} className="h-12" />;
            }
            const info = byDate.get(cell.dateKey);
            const hasCheckin = checkinMap.has(cell.dateKey);
            const isSelected = cell.dateKey === selectedDateKey;
            const isToday = cell.dateKey === todayKey;
            const waterGoalMet = (info?.waterMl ?? 0) >= goals.dailyWaterMl;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDateKey(cell.dateKey!)}
                aria-label={`${formatDateCN(cell.dateKey)}${info ? `，有 ${info.items.length} 条记录` : '，未记录'}`}
                aria-pressed={isSelected}
                className={`relative flex h-12 flex-col items-center justify-center rounded-2xl border text-xs transition ${
                  isSelected
                    ? 'border-teal-600 bg-teal-600/18 font-bold text-teal-900 shadow-xs dark:border-teal-400 dark:bg-teal-400/20 dark:text-teal-100'
                    : info?.hasAlert
                      ? 'border-rose-300/80 bg-rose-500/10 text-rose-800 dark:border-rose-700/60 dark:text-rose-200'
                      : waterGoalMet
                        ? 'border-teal-300/60 bg-teal-500/10 text-slate-800 dark:border-teal-700/40 dark:text-slate-100'
                        : isToday
                          ? 'border-sky-400/70 bg-white/60 font-semibold text-teal-700 dark:border-sky-500/60 dark:bg-white/10 dark:text-teal-300'
                          : 'border-transparent hover:bg-white/50 dark:hover:bg-white/5'
                }`}
              >
                <span className="tabular-nums">{cell.day}</span>
                <div className="mt-1 flex h-1.5 items-center gap-0.5">
                  {info?.hasUrination && <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />}
                  {info?.hasHydration && <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />}
                  {info?.hasEjaculation && <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />}
                  {hasCheckin && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                  {info?.hasAlert && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-3.5 border-t border-white/50 pt-3 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-teal-500" /> 排尿
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-500" /> 饮水
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-indigo-500" /> 排精
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> 状态打卡
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> 需关注症状
          </span>
        </div>
      </div>

      {/* Selected Day Panel */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {formatDateCN(selectedDateKey)} ·{' '}
            {selectedDayData ? `共 ${selectedDayData.items.length} 条记录` : '当日未记录（数据缺失）'}
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { type: 'urination', label: '补录排尿' },
                { type: 'hydration', label: '补录饮水' },
                { type: 'ejaculation', label: '补录排精' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.type}
                type="button"
                onClick={() => onOpenNewModal(btn.type, selectedDateKey)}
                className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <Plus className="h-3.5 w-3.5" />
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Allow checking/backfilling daily mood & habits on any selected calendar date */}
        <DailyCheckinCard
          dateKey={selectedDateKey}
          checkin={selectedCheckin}
          privacyBlur={privacyBlur}
          compact
          onChange={onSaveCheckin}
        />

        {!selectedDayData ? (
          <div className="glass-card rounded-3xl border-dashed p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            这一天没有事件记录。系统将其标记为“数据缺失”，绝不会假设当日排尿或饮水为 0。您可随时点击上方按钮补录。
          </div>
        ) : (
          <div className="space-y-2.5">
            {selectedDayData.items.map((rec) => (
              <RecordRow
                key={rec.id}
                record={rec}
                privacyBlur={privacyBlur}
                onEdit={onEditRecord}
                onDelete={onDeleteRecord}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
