import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Compass,
  Droplets,
  Eye,
  EyeOff,
  Home,
  LineChart,
  Moon,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import {
  deleteRecord,
  getAllCheckins,
  getAllRecords,
  getGoals,
  getSettings,
  saveCheckin,
  saveCheckinsBatch,
  saveGoals,
  saveRecord,
  saveRecordsBatch,
  saveSettings,
} from './db/storage';
import {
  DEFAULT_GOALS,
  DEFAULT_SETTINGS,
  type DailyCheckin,
  type HealthRecord,
  type HydrationRecord,
  type RecordType,
  type UserGoals,
  type UserSettings,
} from './types/health';
import { computeTrendForecast, generateHealthInsights } from './utils/analytics';
import { toLocalDateKey } from './utils/date';
import { generateSampleCheckins, generateSampleRecords } from './utils/demoData';
import { TodayView } from './components/TodayView';
import { CalendarView } from './components/CalendarView';
import { TrendsView } from './components/TrendsView';
import { InsightsView } from './components/InsightsView';
import { SettingsView } from './components/SettingsView';
import { RecordModal } from './components/RecordModal';
import { PinLockOverlay } from './components/PinLockOverlay';
import { InstallBanner } from './components/InstallBanner';

type NavTab = 'today' | 'calendar' | 'trends' | 'insights' | 'settings';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [checkins, setCheckins] = useState<DailyCheckin[]>([]);
  const [goals, setGoals] = useState<UserGoals>(DEFAULT_GOALS);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [unlocked, setUnlocked] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<RecordType>('urination');
  const [modalDateKey, setModalDateKey] = useState(() => toLocalDateKey(new Date()));
  const [editingRecord, setEditingRecord] = useState<HealthRecord | null>(null);

  const loadAll = useCallback(async () => {
    const [r, c, g, s] = await Promise.all([
      getAllRecords(),
      getAllCheckins(),
      getGoals(),
      getSettings(),
    ]);
    setRecords(r);
    setCheckins(c);
    setGoals(g);
    setSettings(s);
    if (!s.pinHash) {
      setUnlocked(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Apply dark/light theme class
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const useDark =
        settings.theme === 'dark' || (settings.theme === 'system' && Boolean(media?.matches));
      root.classList.toggle('dark', useDark);
    };
    apply();
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, [settings.theme]);

  // Apply discreet title
  useEffect(() => {
    document.title = settings.discreetTitle
      ? '日常记录'
      : '清流健康 · 男性泌尿与生殖健康管理';
  }, [settings.discreetTitle]);

  const insights = useMemo(() => generateHealthInsights(records, goals), [records, goals]);
  const forecast = useMemo(() => computeTrendForecast(records), [records]);
  const urgentCount = insights.filter((i) => i.severity === 'urgent').length;

  const handleOpenNewModal = (type: RecordType, dateKey?: string) => {
    setEditingRecord(null);
    setModalType(type);
    setModalDateKey(dateKey ?? toLocalDateKey(new Date()));
    setModalOpen(true);
  };

  const handleEditRecord = (record: HealthRecord) => {
    setEditingRecord(record);
    setModalType(record.type);
    setModalDateKey(record.dateKey);
    setModalOpen(true);
  };

  const handleSaveRecord = async (record: HealthRecord) => {
    await saveRecord(record);
    await loadAll();
  };

  const handleDeleteRecord = async (record: HealthRecord) => {
    if (!window.confirm('确认删除这条记录吗？删除后无法恢复。')) return;
    await deleteRecord(record.id);
    await loadAll();
  };

  const handleQuickAddWater = async (amountMl: number) => {
    const now = new Date();
    const iso = now.toISOString();
    const rec: HydrationRecord = {
      id: `hydration-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'hydration',
      timestamp: iso,
      dateKey: toLocalDateKey(now),
      amountMl,
      drinkType: 'water',
      createdAt: iso,
      updatedAt: iso,
    };
    await saveRecord(rec);
    await loadAll();
  };

  const handleUpdateGoals = async (next: UserGoals) => {
    await saveGoals(next);
    setGoals(next);
  };

  const handleUpdateSettings = async (next: UserSettings) => {
    await saveSettings(next);
    setSettings(next);
    if (!next.pinHash) setUnlocked(true);
  };

  const handleSaveCheckin = async (checkin: DailyCheckin) => {
    await saveCheckin(checkin);
    setCheckins((prev) => {
      const filtered = prev.filter((c) => c.dateKey !== checkin.dateKey);
      return [checkin, ...filtered].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    });
  };

  const handleLoadDemo = async () => {
    const now = new Date();
    const sample = generateSampleRecords(now);
    const sampleCheckins = generateSampleCheckins(now);
    await Promise.all([saveRecordsBatch(sample), saveCheckinsBatch(sampleCheckins)]);
    await loadAll();
  };

  const toggleQuickTheme = async () => {
    const isDarkNow = document.documentElement.classList.contains('dark');
    await handleUpdateSettings({ ...settings, theme: isDarkNow ? 'light' : 'dark' });
  };

  const toggleQuickPrivacy = async () => {
    await handleUpdateSettings({ ...settings, privacyBlur: !settings.privacyBlur });
  };

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'today', label: '今日', icon: Home },
    { id: 'calendar', label: '日历', icon: CalendarDays },
    { id: 'trends', label: '统计', icon: LineChart },
    { id: 'insights', label: '提示', icon: Compass, badge: urgentCount },
    { id: 'settings', label: '设置', icon: Settings },
  ];

  const brandName = settings.discreetTitle ? '日常记录' : '清流健康';

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        正在读取本地数据...
      </div>
    );
  }

  if (settings.pinHash && !unlocked) {
    return <PinLockOverlay expectedHash={settings.pinHash} onUnlock={() => setUnlocked(true)} />;
  }

  return (
    <div className="liquid-canvas text-slate-900 transition-colors dark:text-slate-100">
      {/* Desktop Left Rail (Liquid Glass) */}
      <aside className="glass-dock fixed inset-y-4 left-4 z-30 hidden w-58 flex-col rounded-3xl p-4 md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <div className="glass-hero flex h-10 w-10 items-center justify-center rounded-2xl text-white">
            <Droplets className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              {brandName}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">液态玻璃 · 本地隐私</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleOpenNewModal('urination')}
          className="glass-hero mb-5 flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-sm font-semibold text-white transition active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          快速记录
        </button>

        <nav aria-label="主导航" className="flex-1 space-y-1">
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'glass-pill text-teal-800 dark:text-teal-200'
                    : 'text-slate-600 hover:bg-white/40 dark:text-slate-400 dark:hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {label}
                </span>
                {badge ? (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto flex items-center justify-between border-t border-white/40 pt-3 dark:border-white/10">
          <button
            type="button"
            onClick={toggleQuickPrivacy}
            aria-label={settings.privacyBlur ? '关闭隐私遮罩' : '开启隐私遮罩'}
            className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs text-slate-600 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-white/10"
          >
            {settings.privacyBlur ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {settings.privacyBlur ? '已遮罩' : '遮罩'}
          </button>
          <button
            type="button"
            onClick={toggleQuickTheme}
            aria-label="切换浅色或深色模式"
            className="rounded-xl p-2 text-slate-600 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-white/10"
          >
            {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </aside>

      {/* Mobile Top Glass Header */}
      <header className="safe-top sticky top-0 z-20 px-3 pb-2 md:hidden">
        <div className="glass-dock flex items-center justify-between rounded-2xl px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <div className="glass-hero flex h-8 w-8 items-center justify-center rounded-xl text-white">
              <Droplets className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              {brandName}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleQuickPrivacy}
              aria-label={settings.privacyBlur ? '关闭隐私遮罩' : '开启隐私遮罩'}
              className={`rounded-xl p-2 transition ${
                settings.privacyBlur
                  ? 'glass-pill text-teal-700 dark:text-teal-300'
                  : 'text-slate-600 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-white/10'
              }`}
            >
              {settings.privacyBlur ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="切换浅色或深色模式"
              className="rounded-xl p-2 text-slate-600 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-white/10"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-3xl px-4 pb-32 pt-3 md:ml-64 md:max-w-4xl md:px-8 md:pb-12 md:pt-8">
        <InstallBanner />
        {activeTab === 'today' && (
          <TodayView
            records={records}
            checkins={checkins}
            goals={goals}
            insights={insights}
            privacyBlur={settings.privacyBlur}
            onQuickAddWater={handleQuickAddWater}
            onSaveCheckin={handleSaveCheckin}
            onOpenNewModal={handleOpenNewModal}
            onEditRecord={handleEditRecord}
            onDeleteRecord={handleDeleteRecord}
            onLoadDemo={handleLoadDemo}
            onJumpInsights={() => setActiveTab('insights')}
          />
        )}
        {activeTab === 'calendar' && (
          <CalendarView
            records={records}
            checkins={checkins}
            goals={goals}
            privacyBlur={settings.privacyBlur}
            onSaveCheckin={handleSaveCheckin}
            onOpenNewModal={handleOpenNewModal}
            onEditRecord={handleEditRecord}
            onDeleteRecord={handleDeleteRecord}
          />
        )}
        {activeTab === 'trends' && (
          <TrendsView
            records={records}
            checkins={checkins}
            goals={goals}
            privacyBlur={settings.privacyBlur}
          />
        )}
        {activeTab === 'insights' && (
          <InsightsView
            records={records}
            goals={goals}
            insights={insights}
            forecast={forecast}
            privacyBlur={settings.privacyBlur}
          />
        )}
        {activeTab === 'settings' && (
          <SettingsView
            records={records}
            goals={goals}
            settings={settings}
            onUpdateGoals={handleUpdateGoals}
            onUpdateSettings={handleUpdateSettings}
            onDataMutated={loadAll}
            onLoadDemo={handleLoadDemo}
          />
        )}
      </main>

      {/* Mobile Floating Liquid Glass Add Button */}
      <button
        type="button"
        onClick={() => handleOpenNewModal('urination')}
        aria-label="快速新增记录"
        className="glass-hero fixed bottom-24 right-4 z-20 flex h-13 w-13 items-center justify-center rounded-full text-white transition active:scale-95 md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Mobile Floating Liquid Glass Bottom Dock */}
      <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-2 md:hidden">
        <nav
          aria-label="移动端底部导航"
          className="glass-dock pointer-events-auto mx-auto grid max-w-md grid-cols-5 rounded-[28px] p-1.5"
        >
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-[22px] py-2 text-[11px] font-medium transition-all ${
                  active
                    ? 'glass-pill text-teal-800 dark:text-teal-200'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
                {badge ? (
                  <span className="absolute right-2.5 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white shadow-xs">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Record Add / Edit Modal */}
      <RecordModal
        open={modalOpen}
        initialType={modalType}
        targetDateKey={modalDateKey}
        editingRecord={editingRecord}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveRecord}
      />
    </div>
  );
}

export default App;
