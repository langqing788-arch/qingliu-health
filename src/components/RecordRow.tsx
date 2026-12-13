import React from 'react';
import { Activity, Droplets, Sparkles, Pencil, Trash2, Moon } from 'lucide-react';
import {
  CLARITY_LABELS,
  DRINK_TYPE_LABELS,
  EJACULATION_CONTEXT_LABELS,
  EJACULATION_SYMPTOM_LABELS,
  FOAM_LABELS,
  URINATION_SYMPTOM_LABELS,
  URINE_COLOR_SCALE,
  type HealthRecord,
} from '../types/health';
import { formatTimeShort } from '../utils/date';

interface RecordRowProps {
  record: HealthRecord;
  privacyBlur: boolean;
  onEdit: (record: HealthRecord) => void;
  onDelete: (record: HealthRecord) => void;
}

const colorLookup = new Map(URINE_COLOR_SCALE.map((c) => [c.id, c]));

export const RecordRow: React.FC<RecordRowProps> = ({ record, privacyBlur, onEdit, onDelete }) => {
  const time = formatTimeShort(record.timestamp);

  return (
    <div className="glass-card flex items-start justify-between gap-3 rounded-2xl p-3.5 transition">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {/* Icon */}
        {record.type === 'urination' && (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            <Activity className="h-4 w-4" />
          </div>
        )}
        {record.type === 'hydration' && (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
            <Droplets className="h-4 w-4" />
          </div>
        )}
        {record.type === 'ejaculation' && (
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <Sparkles className="h-4 w-4" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
              {time}
            </span>
            {record.type === 'urination' && (
              <>
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  排尿 <span className={privacyBlur ? 'privacy-blur' : ''}>{record.volumeMl} ml</span>
                </span>
                {record.isNocturia && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    <Moon className="h-2.5 w-2.5" />
                    夜尿
                  </span>
                )}
              </>
            )}
            {record.type === 'hydration' && (
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                饮水 <span className={privacyBlur ? 'privacy-blur' : ''}>{record.amountMl} ml</span>
                <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                  · {DRINK_TYPE_LABELS[record.drinkType]}
                </span>
              </span>
            )}
            {record.type === 'ejaculation' && (
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                排精记录
                <span className={`ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400 ${privacyBlur ? 'privacy-blur' : ''}`}>
                  · {EJACULATION_CONTEXT_LABELS[record.context]}
                </span>
              </span>
            )}
          </div>

          {/* Detail tags */}
          {record.type === 'urination' && (
            <div className={`mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] ${privacyBlur ? 'privacy-blur' : ''}`}>
              {(() => {
                const c = colorLookup.get(record.color);
                return (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-2 py-0.5 text-slate-700 dark:border-slate-700 dark:text-slate-300">
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-slate-400/50"
                      style={{ backgroundColor: c?.swatchHex ?? '#fde047' }}
                    />
                    {c ? `${c.code}·${c.label}` : record.color}
                  </span>
                );
              })()}
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {CLARITY_LABELS[record.clarity]}
              </span>
              {record.foam !== 'none' && (
                <span
                  className={`rounded-full px-2 py-0.5 ${
                    record.foam === 'persistent'
                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {FOAM_LABELS[record.foam]}
                </span>
              )}
              {record.symptoms.map((sym) => (
                <span
                  key={sym}
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    sym === 'visible_hematuria' || sym === 'dysuria'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200'
                      : 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200'
                  }`}
                >
                  {URINATION_SYMPTOM_LABELS[sym]}
                </span>
              ))}
            </div>
          )}

          {record.type === 'ejaculation' && (
            <div className={`mt-1.5 flex flex-wrap gap-1.5 text-[11px] ${privacyBlur ? 'privacy-blur' : ''}`}>
              {record.symptoms.map((sym) => (
                <span
                  key={sym}
                  className={`rounded-full px-2 py-0.5 ${
                    sym === 'hematospermia' || sym === 'pain'
                      ? 'bg-rose-100 font-medium text-rose-800 dark:bg-rose-950/70 dark:text-rose-200'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {EJACULATION_SYMPTOM_LABELS[sym]}
                </span>
              ))}
            </div>
          )}

          {record.note && (
            <p className={`mt-1.5 text-xs text-slate-500 dark:text-slate-400 ${privacyBlur ? 'privacy-blur' : ''}`}>
              {record.note}
            </p>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => onEdit(record)}
          aria-label="编辑该条记录"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(record)}
          aria-label="删除该条记录"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
