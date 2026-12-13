import React, { useRef, useState } from 'react';
import {
  Database,
  Download,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  Monitor,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  clearAllLocalData,
  clearRecordsByType,
  exportAllData,
  hashPin,
  importDataFromJson,
} from '../db/storage';
import {
  type HealthRecord,
  type ThemeMode,
  type UserGoals,
  type UserSettings,
} from '../types/health';
import { buildDoctorSummaryText, buildRecordsCsv, downloadTextFile } from '../utils/exportFormats';

interface SettingsViewProps {
  records: HealthRecord[];
  goals: UserGoals;
  settings: UserSettings;
  onUpdateGoals: (next: UserGoals) => Promise<void>;
  onUpdateSettings: (next: UserSettings) => Promise<void>;
  onDataMutated: () => Promise<void>;
  onLoadDemo: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  records,
  goals,
  settings,
  onUpdateGoals,
  onUpdateSettings,
  onDataMutated,
  onLoadDemo,
}) => {
  const [waterGoal, setWaterGoal] = useState(goals.dailyWaterMl);
  const [nocturiaMax, setNocturiaMax] = useState(goals.nocturiaMaxPerNight);
  const [cutoffHour, setCutoffHour] = useState(goals.eveningCutoffHour);
  const [enableRhythmRef, setEnableRhythmRef] = useState(goals.enableEjaculationRhythmRef);
  const [rhythmMin, setRhythmMin] = useState(goals.ejaculationRhythmDaysMin ?? 2);
  const [rhythmMax, setRhythmMax] = useState(goals.ejaculationRhythmDaysMax ?? 7);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateGoals({
      ...goals,
      dailyWaterMl: Math.max(500, Math.min(6000, Number(waterGoal) || 2000)),
      nocturiaMaxPerNight: Math.max(0, Math.min(5, Number(nocturiaMax) || 1)),
      eveningCutoffHour: Math.max(17, Math.min(23, Number(cutoffHour) || 21)),
      enableEjaculationRhythmRef: enableRhythmRef,
      ejaculationRhythmDaysMin: Math.max(1, Math.min(30, Number(rhythmMin) || 2)),
      ejaculationRhythmDaysMax: Math.max(1, Math.min(60, Number(rhythmMax) || 7)),
    });
    flash('已保存个人目标设置');
  };

  const handleExportJson = async () => {
    const payload = await exportAllData();
    downloadTextFile(
      `qingliu-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    flash('已导出完整 JSON 本地备份');
  };

  const handleExportCsv = () => {
    const csv = buildRecordsCsv(records);
    downloadTextFile(
      `qingliu-records-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    flash('已导出 CSV 表格（支持 Excel 直接打开）');
  };

  const handleExportDoctorTxt = () => {
    const txt = buildDoctorSummaryText(records, 30, goals);
    downloadTextFile(
      `qingliu-doctor-summary-${new Date().toISOString().slice(0, 10)}.txt`,
      txt,
      'text/plain;charset=utf-8'
    );
    flash('已导出近 30 天就医参考摘要');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = await importDataFromJson(text, 'merge');
      await onDataMutated();
      flash(
        `导入成功：已合并 ${result.importedCount} 条记录${result.skippedCount > 0 ? `（跳过 ${result.skippedCount} 条格式不符）` : ''}`
      );
    } catch (err) {
      flash(err instanceof Error ? err.message : '导入失败');
    } finally {
      e.target.value = '';
    }
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,8}$/.test(pinDraft)) {
      flash('请输入 4–8 位纯数字 PIN 码');
      return;
    }
    const digest = await hashPin(pinDraft);
    await onUpdateSettings({ ...settings, pinHash: digest });
    setPinDraft('');
    flash('已启用本地 PIN 隐私锁（下次打开生效）');
  };

  const handleDisablePin = async () => {
    await onUpdateSettings({ ...settings, pinHash: null });
    flash('已关闭本地 PIN 锁');
  };

  const handleClearType = async (type: 'urination' | 'hydration' | 'ejaculation', label: string) => {
    await clearRecordsByType(type);
    await onDataMutated();
    flash(`已清除全部${label}`);
  };

  const handleClearAll = async () => {
    await clearAllLocalData();
    setConfirmClearAll(false);
    await onDataMutated();
    flash('已彻底清除当前设备上的全部本地数据');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">目标、隐私与数据管理</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          无账号、无社交、数据 100% 存储在您设备的浏览器 IndexedDB 中
        </p>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-100"
        >
          {statusMsg}
        </div>
      )}

      {/* Custom Goals */}
      <form
        onSubmit={handleSaveGoals}
        className="glass-card space-y-4 rounded-3xl p-5"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">用户自定义目标</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
              每日饮水目标 (ml)
            </span>
            <input
              type="number"
              min={500}
              max={6000}
              step={100}
              value={waterGoal}
              onChange={(e) => setWaterGoal(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/70"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
              夜尿关注阈值 (次/夜)
            </span>
            <input
              type="number"
              min={0}
              max={5}
              value={nocturiaMax}
              onChange={(e) => setNocturiaMax(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/70"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
              晚间控水提示时刻 (时)
            </span>
            <input
              type="number"
              min={17}
              max={23}
              value={cutoffHour}
              onChange={(e) => setCutoffHour(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/70"
            />
          </label>
        </div>

        <div className="space-y-2 border-t border-white/50 pt-3 dark:border-white/10">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div>
              <span className="block text-xs font-medium text-slate-800 dark:text-slate-100">
                启用个人排精节奏参考区间（完全可选）
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                医学上无固定正常周期，仅用于记录您个人偏好的舒适节奏
              </span>
            </div>
            <input
              type="checkbox"
              checked={enableRhythmRef}
              onChange={(e) => setEnableRhythmRef(e.target.checked)}
              className="h-5 w-5 accent-teal-600"
            />
          </label>
          {enableRhythmRef && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="block">
                <span className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
                  个人参考最短间隔 (天)
                </span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={rhythmMin}
                  onChange={(e) => setRhythmMin(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/70"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-600 dark:text-slate-300">
                  个人参考最长间隔 (天)
                </span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={rhythmMax}
                  onChange={(e) => setRhythmMax(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800/70"
                />
              </label>
            </div>
          )}
        </div>

        <button
          type="submit"
          className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          保存目标
        </button>
      </form>

      {/* Theme Mode */}
      <section className="glass-card space-y-3 rounded-3xl p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">外观与深色模式</h2>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'light', label: '白天浅色', icon: Sun },
              { id: 'dark', label: '夜间深色', icon: Moon },
              { id: 'system', label: '跟随系统', icon: Monitor },
            ] as Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={settings.theme === id}
              onClick={() => onUpdateSettings({ ...settings, theme: id })}
              className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-medium transition ${
                settings.theme === id
                  ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-400 dark:bg-teal-950/60 dark:text-teal-200'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Privacy Controls */}
      <section className="glass-card space-y-4 rounded-3xl p-5">
        <div className="flex items-center gap-2">
          <EyeOff className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">隐私保护</h2>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3">
          <div>
            <span className="block text-xs font-medium text-slate-800 dark:text-slate-100">
              隐私模糊遮罩
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              模糊数值、颜色、症状与趋势图，防止公共场所旁人瞥见
            </span>
          </div>
          <input
            type="checkbox"
            checked={settings.privacyBlur}
            onChange={(e) => onUpdateSettings({ ...settings, privacyBlur: e.target.checked })}
            className="h-5 w-5 accent-teal-600"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-3">
          <div>
            <span className="block text-xs font-medium text-slate-800 dark:text-slate-100">
              低调应用标题（隐身显示）
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              将浏览器标签与顶部名称显示为“日常记录”
            </span>
          </div>
          <input
            type="checkbox"
            checked={settings.discreetTitle}
            onChange={(e) => onUpdateSettings({ ...settings, discreetTitle: e.target.checked })}
            className="h-5 w-5 accent-teal-600"
          />
        </label>

        {/* Local PIN Lock */}
        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-100">
              <Lock className="h-3.5 w-3.5 text-slate-500" />
              本地 PIN 锁（SHA-256 仅存本地）
            </span>
            <span className="text-[11px] text-slate-500">
              {settings.pinHash ? '已开启' : '未开启'}
            </span>
          </div>
          {settings.pinHash ? (
            <button
              type="button"
              onClick={handleDisablePin}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              关闭 PIN 锁
            </button>
          ) : (
            <form onSubmit={handleSetPin} className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value)}
                placeholder="设置 4–8 位数字 PIN"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
              >
                启用 PIN
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Import / Export & Clear */}
      <section className="glass-card space-y-4 rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            本地数据导入 / 导出与清除
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            当前共 {records.length} 条记录
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4 text-teal-600" />
            导出 JSON 完整备份
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Upload className="h-4 w-4 text-sky-600" />
            导入 JSON 备份（合并）
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            导出 CSV 表格
          </button>

          <button
            type="button"
            onClick={handleExportDoctorTxt}
            className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileText className="h-4 w-4 text-indigo-600" />
            导出就医摘要 (.txt)
          </button>
        </div>

        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={async () => {
              await onLoadDemo();
              flash('已加载 24 天模拟示例数据（含 3 天刻意留白以验证缺测逻辑）');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-medium text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200"
          >
            <Database className="h-3.5 w-3.5" />
            加载 24 天示例数据
          </button>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">清除本地记录</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleClearType('urination', '排尿记录')}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300"
            >
              仅清除排尿记录
            </button>
            <button
              type="button"
              onClick={() => handleClearType('hydration', '饮水记录')}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300"
            >
              仅清除饮水记录
            </button>
            <button
              type="button"
              onClick={() => handleClearType('ejaculation', '排精记录')}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-rose-300 hover:text-rose-700 dark:border-slate-700 dark:text-slate-300"
            >
              仅清除排精记录
            </button>
          </div>

          {!confirmClearAll ? (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              清除全部本地数据
            </button>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs dark:border-rose-900 dark:bg-rose-950/40">
              <span className="font-medium text-rose-900 dark:text-rose-200">
                确认永久删除全部记录与设置？（不可撤销，建议先导出 JSON 备份）
              </span>
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
              >
                确认彻底清除
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </section>

      {/* About & Zero-Social Promise */}
      <footer className="rounded-2xl border border-slate-200/80 bg-slate-100/70 p-4 text-[11px] leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
        <p className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
          <ShieldCheck className="h-4 w-4 text-teal-600" />
          清流健康 PWA v1.1 · 隐私与医学边界承诺
        </p>
        <p className="mt-1">
          本应用不做任何社交、社区、排行或云端账号功能；所有数据仅存于当前设备 IndexedDB，可离线使用。本应用不提供医疗诊断或疾病概率预测，任何持续不适或血尿/血精等红旗症状请及时就医。
        </p>
      </footer>
    </div>
  );
};
