export type RecordType = 'urination' | 'hydration' | 'ejaculation';

export type UrineColorLevel =
  | 'clear'
  | 'pale_straw'
  | 'light_yellow'
  | 'yellow'
  | 'amber'
  | 'dark_amber'
  | 'pink_red'
  | 'brown_cloudy';

export type UrineClarity = 'clear' | 'slightly_cloudy' | 'cloudy' | 'sediment';

export type UrineFoamLevel = 'none' | 'mild_transient' | 'persistent';

export type UrineVolumePreset = 'small' | 'medium' | 'large';

export type UrinationSymptom =
  | 'urgency' // 尿急
  | 'dysuria' // 尿痛/灼热感
  | 'frequency' // 尿频
  | 'hesitancy' // 排尿费力/尿线变细
  | 'incomplete' // 尿不尽感
  | 'dribbling' // 尿后滴沥
  | 'flank_pelvic_pain' // 下腹/腰部/会阴不适
  | 'visible_hematuria'; // 肉眼可见血色

export type DrinkType = 'water' | 'tea' | 'coffee' | 'sugary' | 'electrolyte' | 'other';

export type EjaculationContext = 'solo' | 'partner' | 'nocturnal' | 'other';

export type EjaculationSymptom =
  | 'none'
  | 'pain' // 射精疼痛/不适
  | 'hematospermia' // 精液带血/暗红
  | 'pelvic_ache' // 事后下腹或会阴隐痛
  | 'fatigue'; // 明显疲惫

export interface BaseRecord {
  id: string;
  type: RecordType;
  timestamp: string; // ISO string
  dateKey: string; // YYYY-MM-DD in local timezone
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UrinationRecord extends BaseRecord {
  type: 'urination';
  volumeMl: number;
  volumePreset?: UrineVolumePreset;
  color: UrineColorLevel;
  clarity: UrineClarity;
  foam: UrineFoamLevel;
  isNocturia: boolean;
  symptoms: UrinationSymptom[];
}

export interface HydrationRecord extends BaseRecord {
  type: 'hydration';
  amountMl: number;
  drinkType: DrinkType;
}

export interface EjaculationRecord extends BaseRecord {
  type: 'ejaculation';
  context: EjaculationContext;
  symptoms: EjaculationSymptom[];
}

export type HealthRecord = UrinationRecord | HydrationRecord | EjaculationRecord;

export type EnergyLevel = 'great' | 'good' | 'normal' | 'tired' | 'exhausted';
export type SleepQuality = 'good' | 'light' | 'poor';
export type DailyHabitTag =
  | 'exercise' // 运动出汗
  | 'sedentary' // 久坐
  | 'stay_up_late' // 熬夜
  | 'alcohol' // 饮酒
  | 'caffeine_late' // 晚间咖啡/浓茶
  | 'spicy' // 辛辣饮食
  | 'holding_urine'; // 曾憋尿

export interface DailyCheckin {
  dateKey: string; // YYYY-MM-DD (primary key)
  energy?: EnergyLevel;
  sleep?: SleepQuality;
  habits: DailyHabitTag[];
  morningErection?: 'yes' | 'no' | 'skip';
  updatedAt: string;
}

export const ENERGY_LABELS: Record<EnergyLevel, string> = {
  great: '精力充沛',
  good: '状态良好',
  normal: '平稳一般',
  tired: '略感疲惫',
  exhausted: '明显倦怠',
};

export const SLEEP_LABELS: Record<SleepQuality, string> = {
  good: '睡眠安稳',
  light: '易醒浅眠',
  poor: '熬夜/失眠',
};

export const HABIT_LABELS: Record<DailyHabitTag, string> = {
  exercise: '运动出汗',
  sedentary: '久坐办公',
  stay_up_late: '熬夜',
  alcohol: '饮酒',
  caffeine_late: '晚间茶/咖啡',
  spicy: '辛辣刺激',
  holding_urine: '曾憋尿',
};

export interface HealthArticle {
  id: string;
  tag: string;
  title: string;
  summary: string;
  points: string[];
}

export const HEALTH_KNOWLEDGE_ARTICLES: HealthArticle[] = [
  {
    id: 'urine-color-guide',
    tag: '尿色观察',
    title: '尿液颜色色卡怎么看？什么时候只是缺水，什么时候该就医？',
    summary: '极淡稻草黄到浅黄色通常反映水合状态良好，深黄多与浓缩或晨尿相关。',
    points: [
      '1–4 级（透明至明黄）：常规范围，可按日常节奏补水；长期完全透明也可适当避免短时过量猛喝。',
      '5–6 级（琥珀黄/深黄）：常见于饮水不足、出汗多或服用 B 族维生素，补水后若能变浅通常无需过度紧张。',
      '7–8 级（粉红/淡红/棕褐）：排除火龙果、甜菜根或药物染色后，若出现肉眼血尿或持续浓茶色，建议尽快到泌尿外科查尿常规。',
    ],
  },
  {
    id: 'foam-urine',
    tag: '泡沫观察',
    title: '尿里有泡沫就是异常吗？如何区分一过性泡沫与持续泡沫',
    summary: '排尿冲击力大、尿液浓缩或马桶清洁剂都会产生泡沫，不必见到泡沫就恐慌。',
    points: [
      '几秒到数十秒内明显消散的大气泡，多与尿流速度和尿液浓缩有关。',
      '若充分饮水后仍反复出现细密、层叠且静置数分钟久不消散的泡沫，建议择期做一次尿常规检查确认。',
    ],
  },
  {
    id: 'nocturia-habits',
    tag: '夜尿与睡眠',
    title: '夜尿次数增多，先观察哪些生活习惯？',
    summary: '入睡后起夜排尿（夜尿）受晚间饮水、咖啡因、酒精、室温和睡眠浅等多种因素影响。',
    points: [
      '尝试在睡前 2–3 小时逐步减少大量饮水，并留意晚餐或晚间是否摄入茶、咖啡、酒精或高盐食物。',
      '如果调整作息与晚间饮水后，夜尿仍频繁影响睡眠或伴随排尿费力、尿不尽感，建议带着排尿日记咨询泌尿外科医生。',
    ],
  },
  {
    id: 'ejaculation-myth',
    tag: '科学辟谣',
    title: '医学上存在统一的“正常排精周期”吗？',
    summary: '不存在。排精频率因年龄、精力、压力、睡眠与伴侣关系而自然波动。',
    points: [
      '不需要用“每周必须几次”或“必须禁欲几天”来焦虑自己，核心参考指标是次日精力是否舒适、有无疼痛或不适。',
      '若出现射精疼痛、精液带血（血精）或持续下腹/会阴胀痛，应暂停刺激并及时前往泌尿外科或男科面诊。',
    ],
  },
  {
    id: 'red-flags',
    tag: '就医边界',
    title: '哪些红旗症状建议尽快就医，而不是继续在家观望？',
    summary: '个人记录工具仅用于日常观察与就诊沟通辅助，不能替代专业检查。',
    points: [
      '无痛或伴痛的肉眼血尿、持续暗红/棕褐色尿液，或精液带血。',
      '持续或反复的排尿灼痛、尿急尿痛、射精痛，或伴随发热、寒战、单侧腰痛。',
      '明显排尿困难、尿线显著变细或尿潴留感。就诊前可在本应用“设置/提示”中导出近 30 天就医摘要。',
    ],
  },
];

export interface UserGoals {
  dailyWaterMl: number;
  nocturiaMaxPerNight: number;
  eveningCutoffHour: number; // e.g., 21 means remind to taper fluid after 21:00
  enableEjaculationRhythmRef: boolean;
  ejaculationRhythmDaysMin?: number;
  ejaculationRhythmDaysMax?: number;
}

export type ThemeMode = 'system' | 'light' | 'dark';

export interface UserSettings {
  theme: ThemeMode;
  privacyBlur: boolean;
  discreetTitle: boolean;
  pinHash: string | null;
  onboardingSeen: boolean;
}

export interface ExportPayloadV1 {
  schemaVersion: '1.1.0';
  app: 'men-urology-health-pwa';
  exportedAt: string;
  records: HealthRecord[];
  checkins?: DailyCheckin[];
  goals: UserGoals;
  settings: Omit<UserSettings, 'pinHash'>;
}

export interface UrineColorMeta {
  id: UrineColorLevel;
  code: string;
  label: string;
  shortDesc: string;
  swatchHex: string;
  textDark: boolean;
  alertLevel: 'normal' | 'hydrate' | 'warning';
}

export const URINE_COLOR_SCALE: UrineColorMeta[] = [
  {
    id: 'clear',
    code: '1',
    label: '透明无色',
    shortDesc: '水分充足或短时饮水较多',
    swatchHex: '#F8FAFC',
    textDark: true,
    alertLevel: 'normal',
  },
  {
    id: 'pale_straw',
    code: '2',
    label: '极淡稻草黄',
    shortDesc: '常见理想水合状态',
    swatchHex: '#FEFCE8',
    textDark: true,
    alertLevel: 'normal',
  },
  {
    id: 'light_yellow',
    code: '3',
    label: '浅黄色',
    shortDesc: '水分状态良好',
    swatchHex: '#FEF08A',
    textDark: true,
    alertLevel: 'normal',
  },
  {
    id: 'yellow',
    code: '4',
    label: '明黄色',
    shortDesc: '常规范围，可按需补水',
    swatchHex: '#FDE047',
    textDark: true,
    alertLevel: 'normal',
  },
  {
    id: 'amber',
    code: '5',
    label: '琥珀黄',
    shortDesc: '尿液偏浓缩，建议适当补水',
    swatchHex: '#F59E0B',
    textDark: true,
    alertLevel: 'hydrate',
  },
  {
    id: 'dark_amber',
    code: '6',
    label: '深黄 / 浓茶色',
    shortDesc: '明显浓缩或受药物/食物影响，持续出现建议关注',
    swatchHex: '#B45309',
    textDark: false,
    alertLevel: 'hydrate',
  },
  {
    id: 'pink_red',
    code: '7',
    label: '粉红 / 淡红',
    shortDesc: '如非食物/药物染色，需警惕血尿并尽快就医',
    swatchHex: '#F43F5E',
    textDark: false,
    alertLevel: 'warning',
  },
  {
    id: 'brown_cloudy',
    code: '8',
    label: '棕褐 / 异常浑浊',
    shortDesc: '如持续出现或伴不适，建议及时就医检查',
    swatchHex: '#78350F',
    textDark: false,
    alertLevel: 'warning',
  },
];

export const CLARITY_LABELS: Record<UrineClarity, string> = {
  clear: '清澈透明',
  slightly_cloudy: '轻度微浊',
  cloudy: '明显浑浊',
  sediment: '含沉淀/絮状物',
};

export const FOAM_LABELS: Record<UrineFoamLevel, string> = {
  none: '无泡沫',
  mild_transient: '少量且很快消散',
  persistent: '较多且久不消散',
};

export const URINATION_SYMPTOM_LABELS: Record<UrinationSymptom, string> = {
  urgency: '尿急',
  dysuria: '尿痛 / 灼热感',
  frequency: '尿频',
  hesitancy: '排尿费力 / 尿线变细',
  incomplete: '尿不尽感',
  dribbling: '尿后滴沥',
  flank_pelvic_pain: '下腹 / 腰部 / 会阴不适',
  visible_hematuria: '肉眼血尿',
};

export const DRINK_TYPE_LABELS: Record<DrinkType, string> = {
  water: '白开水 / 矿泉水',
  tea: '茶饮',
  coffee: '咖啡',
  sugary: '含糖饮料',
  electrolyte: '电解质 / 运动饮',
  other: '其他饮品',
};

export const EJACULATION_CONTEXT_LABELS: Record<EjaculationContext, string> = {
  solo: '个人自慰',
  partner: '伴侣亲密',
  nocturnal: '夜间遗精',
  other: '其他',
};

export const EJACULATION_SYMPTOM_LABELS: Record<EjaculationSymptom, string> = {
  none: '无不适',
  pain: '射精疼痛 / 灼痛',
  hematospermia: '血精 / 暗红精液',
  pelvic_ache: '下腹或会阴隐痛',
  fatigue: '明显疲惫',
};

export const DEFAULT_GOALS: UserGoals = {
  dailyWaterMl: 2000,
  nocturiaMaxPerNight: 1,
  eveningCutoffHour: 21,
  enableEjaculationRhythmRef: false,
  ejaculationRhythmDaysMin: 2,
  ejaculationRhythmDaysMax: 7,
};

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'system',
  privacyBlur: false,
  discreetTitle: false,
  pinHash: null,
  onboardingSeen: false,
};
