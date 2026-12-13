import React, { useEffect, useState } from 'react';
import { X, AlertTriangle, Droplets, Activity, Sparkles } from 'lucide-react';
import {
  CLARITY_LABELS,
  DRINK_TYPE_LABELS,
  EJACULATION_CONTEXT_LABELS,
  EJACULATION_SYMPTOM_LABELS,
  FOAM_LABELS,
  URINATION_SYMPTOM_LABELS,
  URINE_COLOR_SCALE,
  type DrinkType,
  type EjaculationContext,
  type EjaculationRecord,
  type EjaculationSymptom,
  type HealthRecord,
  type HydrationRecord,
  type RecordType,
  type UrinationRecord,
  type UrinationSymptom,
  type UrineClarity,
  type UrineColorLevel,
  type UrineFoamLevel,
  type UrineVolumePreset,
} from '../types/health';
import {
  combineDateKeyAndTime,
  formatDateCN,
  formatTimeShort,
  isLikelyNocturiaHour,
  toLocalTimeInput,
} from '../utils/date';

interface RecordModalProps {
  open: boolean;
  initialType: RecordType;
  targetDateKey: string;
  editingRecord: HealthRecord | null;
  onClose: () => void;
  onSave: (record: HealthRecord) => Promise<void>;
}

const VOLUME_PRESETS: Array<{ id: UrineVolumePreset; label: string; ml: number }> = [
  { id: 'small', label: '少量 (~100ml)', ml: 100 },
  { id: 'medium', label: '适中 (~250ml)', ml: 250 },
  { id: 'large', label: '较多 (~400ml)', ml: 400 },
];

const WATER_QUICK_AMOUNTS = [150, 250, 350, 500];

export const RecordModal: React.FC<RecordModalProps> = ({
  open,
  initialType,
  targetDateKey,
  editingRecord,
  onClose,
  onSave,
}) => {
  const [recordType, setRecordType] = useState<RecordType>(initialType);
  const [dateKey, setDateKey] = useState(targetDateKey);
  const [timeStr, setTimeStr] = useState(() => toLocalTimeInput(new Date()));
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Urination fields
  const [volumeMl, setVolumeMl] = useState(250);
  const [volumePreset, setVolumePreset] = useState<UrineVolumePreset | undefined>('medium');
  const [color, setColor] = useState<UrineColorLevel>('pale_straw');
  const [clarity, setClarity] = useState<UrineClarity>('clear');
  const [foam, setFoam] = useState<UrineFoamLevel>('none');
  const [isNocturia, setIsNocturia] = useState(false);
  const [urinSymptoms, setUrinSymptoms] = useState<UrinationSymptom[]>([]);

  // Hydration fields
  const [amountMl, setAmountMl] = useState(250);
  const [drinkType, setDrinkType] = useState<DrinkType>('water');

  // Ejaculation fields
  const [ejacContext, setEjacContext] = useState<EjaculationContext>('solo');
  const [ejacSymptoms, setEjacSymptoms] = useState<EjaculationSymptom[]>(['none']);

  useEffect(() => {
    if (!open) return;
    if (editingRecord) {
      setRecordType(editingRecord.type);
      setDateKey(editingRecord.dateKey);
      setTimeStr(formatTimeShort(editingRecord.timestamp));
      setNote(editingRecord.note ?? '');
      if (editingRecord.type === 'urination') {
        setVolumeMl(editingRecord.volumeMl);
        setVolumePreset(editingRecord.volumePreset);
        setColor(editingRecord.color);
        setClarity(editingRecord.clarity);
        setFoam(editingRecord.foam);
        setIsNocturia(editingRecord.isNocturia);
        setUrinSymptoms(editingRecord.symptoms);
      } else if (editingRecord.type === 'hydration') {
        setAmountMl(editingRecord.amountMl);
        setDrinkType(editingRecord.drinkType);
      } else {
        setEjacContext(editingRecord.context);
        setEjacSymptoms(editingRecord.symptoms.length > 0 ? editingRecord.symptoms : ['none']);
      }
    } else {
      const nowTime = toLocalTimeInput(new Date());
      setRecordType(initialType);
      setDateKey(targetDateKey);
      setTimeStr(nowTime);
      setNote('');
      setVolumeMl(250);
      setVolumePreset('medium');
      setColor('pale_straw');
      setClarity('clear');
      setFoam('none');
      setIsNocturia(isLikelyNocturiaHour(nowTime));
      setUrinSymptoms([]);
      setAmountMl(250);
      setDrinkType('water');
      setEjacContext('solo');
      setEjacSymptoms(['none']);
    }
  }, [open, editingRecord, initialType, targetDateKey]);

  if (!open) return null;

  const handleTimeChange = (nextTime: string) => {
    setTimeStr(nextTime);
    if (!editingRecord && recordType === 'urination') {
      setIsNocturia(isLikelyNocturiaHour(nextTime));
    }
  };

  const toggleUrinSymptom = (sym: UrinationSymptom) => {
    setUrinSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const toggleEjacSymptom = (sym: EjaculationSymptom) => {
    if (sym === 'none') {
      setEjacSymptoms(['none']);
      return;
    }
    setEjacSymptoms((prev) => {
      const filtered = prev.filter((s) => s !== 'none');
      const next = filtered.includes(sym) ? filtered.filter((s) => s !== sym) : [...filtered, sym];
      return next.length === 0 ? ['none'] : next;
    });
  };

  const showUrinationRedFlag =
    recordType === 'urination' &&
    (color === 'pink_red' ||
      color === 'brown_cloudy' ||
      urinSymptoms.includes('visible_hematuria') ||
      urinSymptoms.includes('dysuria'));

  const showEjaculationRedFlag =
    recordType === 'ejaculation' &&
    (ejacSymptoms.includes('hematospermia') || ejacSymptoms.includes('pain'));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const id = editingRecord?.id ?? `${recordType}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const timestamp = combineDateKeyAndTime(dateKey, timeStr);
      const base = {
        id,
        dateKey,
        timestamp,
        note: note.trim() || undefined,
        createdAt: editingRecord?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };

      let payload: HealthRecord;
      if (recordType === 'urination') {
        const rec: UrinationRecord = {
          ...base,
          type: 'urination',
          volumeMl: Math.max(10, Math.min(2000, Number(volumeMl) || 250)),
          volumePreset,
          color,
          clarity,
          foam,
          isNocturia,
          symptoms: urinSymptoms,
        };
        payload = rec;
      } else if (recordType === 'hydration') {
        const rec: HydrationRecord = {
          ...base,
          type: 'hydration',
          amountMl: Math.max(10, Math.min(3000, Number(amountMl) || 250)),
          drinkType,
        };
        payload = rec;
      } else {
        const rec: EjaculationRecord = {
          ...base,
          type: 'ejaculation',
          context: ejacContext,
          symptoms: ejacSymptoms,
        };
        payload = rec;
      }

      await onSave(payload);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-modal-title"
    >
      <div className="glass-sheet max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[32px] sm:rounded-[32px]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/50 bg-white/50 px-5 py-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60">
          <div>
            <h2 id="record-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {editingRecord ? '编辑记录' : '新增记录'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatDateCN(dateKey)} · 本地保存，不上云
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-5">
          {/* Type Switcher (only when adding new) */}
          {!editingRecord && (
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80" role="tablist">
              {(
                [
                  { id: 'urination', label: '排尿记录', icon: Activity },
                  { id: 'hydration', label: '饮水记录', icon: Droplets },
                  { id: 'ejaculation', label: '排精记录', icon: Sparkles },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = recordType === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setRecordType(id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-medium transition ${
                      active
                        ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-900 dark:text-teal-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                日期
              </span>
              <input
                type="date"
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                时间
              </span>
              <input
                type="time"
                value={timeStr}
                onChange={(e) => handleTimeChange(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </label>
          </div>

          {/* URINATION FORM */}
          {recordType === 'urination' && (
            <div className="space-y-4">
              {/* Volume */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    估计尿量 (ml)
                  </span>
                  <span className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                    {volumeMl} ml
                  </span>
                </div>
                <div className="mb-2 grid grid-cols-3 gap-2">
                  {VOLUME_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={volumePreset === p.id}
                      onClick={() => {
                        setVolumePreset(p.id);
                        setVolumeMl(p.ml);
                      }}
                      className={`rounded-xl border px-2 py-2 text-xs font-medium transition ${
                        volumePreset === p.id
                          ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={10}
                  max={2000}
                  step={10}
                  value={volumeMl}
                  onChange={(e) => {
                    setVolumePreset(undefined);
                    setVolumeMl(Number(e.target.value));
                  }}
                  aria-label="自定义尿量毫升"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              {/* Urine Color Swatch Card */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  尿液颜色色卡（含编号，方便比对）
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {URINE_COLOR_SCALE.map((c) => {
                    const selected = color === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setColor(c.id)}
                        className={`flex flex-col items-start rounded-xl border p-2 text-left transition ${
                          selected
                            ? 'border-teal-600 ring-2 ring-teal-500/30 dark:border-teal-400'
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        <div className="mb-1.5 flex w-full items-center gap-2">
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300/80 text-[11px] font-bold"
                            style={{
                              backgroundColor: c.swatchHex,
                              color: c.textDark ? '#0f172a' : '#ffffff',
                            }}
                          >
                            {c.code}
                          </span>
                          <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                            {c.label}
                          </span>
                        </div>
                        <span className="line-clamp-2 text-[10px] leading-tight text-slate-500 dark:text-slate-400">
                          {c.shortDesc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clarity & Foam */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    清澈程度
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(CLARITY_LABELS) as UrineClarity[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={clarity === k}
                        onClick={() => setClarity(k)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs transition ${
                          clarity === k
                            ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                            : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {CLARITY_LABELS[k]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    泡沫情况
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(FOAM_LABELS) as UrineFoamLevel[]).map((k) => (
                      <button
                        key={k}
                        type="button"
                        aria-pressed={foam === k}
                        onClick={() => setFoam(k)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs transition ${
                          foam === k
                            ? k === 'persistent'
                              ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                              : 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                            : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {FOAM_LABELS[k]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Nocturia Toggle */}
              <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/60">
                <div>
                  <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">
                    记为夜尿（入睡后起夜排尿）
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    22:00–06:00 会自动建议勾选，可按实际睡眠调整
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isNocturia}
                  onChange={(e) => setIsNocturia(e.target.checked)}
                  className="h-5 w-5 accent-teal-600"
                />
              </label>

              {/* Optional Symptoms */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  可选伴随症状（无不适可不选）
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(URINATION_SYMPTOM_LABELS) as UrinationSymptom[]).map((sym) => {
                    const selected = urinSymptoms.includes(sym);
                    const severe = sym === 'visible_hematuria' || sym === 'dysuria';
                    return (
                      <button
                        key={sym}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleUrinSymptom(sym)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          selected
                            ? severe
                              ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                              : 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {URINATION_SYMPTOM_LABELS[sym]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {showUrinationRedFlag && (
                <div
                  role="alert"
                  className="flex gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <p>
                    安全就医提示：若出现非食物/药物引起的血尿、异常棕褐尿或持续排尿疼痛/灼热，请尽快前往泌尿外科面诊评估，本应用不提供医疗诊断。
                  </p>
                </div>
              )}
            </div>
          )}

          {/* HYDRATION FORM */}
          {recordType === 'hydration' && (
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    饮水量 (ml)
                  </span>
                  <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">
                    {amountMl} ml
                  </span>
                </div>
                <div className="mb-2 grid grid-cols-4 gap-2">
                  {WATER_QUICK_AMOUNTS.map((ml) => (
                    <button
                      key={ml}
                      type="button"
                      aria-pressed={amountMl === ml}
                      onClick={() => setAmountMl(ml)}
                      className={`rounded-xl border py-2 text-xs font-medium transition ${
                        amountMl === ml
                          ? 'border-sky-600 bg-sky-50 text-sky-800 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200'
                          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {ml} ml
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={10}
                  max={3000}
                  step={10}
                  value={amountMl}
                  onChange={(e) => setAmountMl(Number(e.target.value))}
                  aria-label="自定义饮水量毫升"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  饮品类型
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(Object.keys(DRINK_TYPE_LABELS) as DrinkType[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={drinkType === k}
                      onClick={() => setDrinkType(k)}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        drinkType === k
                          ? 'border-sky-600 bg-sky-50 text-sky-800 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200'
                          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {DRINK_TYPE_LABELS[k]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* EJACULATION FORM */}
          {recordType === 'ejaculation' && (
            <div className="space-y-4">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  记录场景（仅个人自我观察，严格本地存储）
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(EJACULATION_CONTEXT_LABELS) as EjaculationContext[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={ejacContext === k}
                      onClick={() => setEjacContext(k)}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                        ejacContext === k
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {EJACULATION_CONTEXT_LABELS[k]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  体感与可选不适症状
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(EJACULATION_SYMPTOM_LABELS) as EjaculationSymptom[]).map((sym) => {
                    const selected = ejacSymptoms.includes(sym);
                    const severe = sym === 'hematospermia' || sym === 'pain';
                    return (
                      <button
                        key={sym}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleEjacSymptom(sym)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          selected
                            ? severe
                              ? 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                              : 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                            : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {EJACULATION_SYMPTOM_LABELS[sym]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {showEjaculationRedFlag && (
                <div
                  role="alert"
                  className="flex gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <p>
                    安全就医提示：如出现精液带血（血精）或反复射精疼痛，建议及时前往泌尿外科或男科门诊检查确认原因。
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Note */}
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              备注（可选）
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="例如：运动后补水、昨晚喝茶较多、服用维生素B后尿色偏黄等"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-2xl border border-slate-200 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-2xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              {submitting ? '保存中...' : editingRecord ? '保存修改' : '保存记录'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
