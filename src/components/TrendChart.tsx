import React, { useState } from 'react';
import { formatMonthDay } from '../utils/date';

export interface ChartPoint {
  dateKey: string;
  value: number | null; // null = missing data, NEVER plotted as 0
  secondaryValue?: number | null;
}

interface TrendChartProps {
  title: string;
  unit: string;
  points: ChartPoint[];
  accentColor: string;
  secondaryColor?: string;
  secondaryLabel?: string;
  goalLine?: number;
  goalLabel?: string;
  baselineBand?: [number, number] | null;
  privacyBlur?: boolean;
}

export const TrendChart: React.FC<TrendChartProps> = ({
  title,
  unit,
  points,
  accentColor,
  secondaryColor,
  secondaryLabel,
  goalLine,
  goalLabel,
  baselineBand,
  privacyBlur = false,
}) => {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const validValues = points
    .map((p) => p.value)
    .filter((v): v is number => v !== null && Number.isFinite(v));

  if (validValues.length === 0) {
    return (
      <div className="glass-card rounded-3xl p-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <p className="mt-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
          该时间窗口内暂无有效记录（未记录日期不补零）
        </p>
      </div>
    );
  }

  const maxCandidate = Math.max(
    ...validValues,
    goalLine ?? 0,
    baselineBand ? baselineBand[1] : 0,
    1
  );
  const yMax = Math.ceil(maxCandidate * 1.15);
  const width = 640;
  const height = 210;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (i: number) =>
    points.length === 1 ? padLeft + plotW / 2 : padLeft + (i / (points.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - (val / yMax) * plotH;

  // Build disconnected polyline segments so missing days create genuine gaps
  const segments: string[] = [];
  let currentSeg: string[] = [];
  points.forEach((p, idx) => {
    if (p.value === null) {
      if (currentSeg.length > 0) {
        segments.push(currentSeg.join(' '));
        currentSeg = [];
      }
    } else {
      currentSeg.push(`${getX(idx).toFixed(1)},${getY(p.value).toFixed(1)}`);
    }
  });
  if (currentSeg.length > 0) segments.push(currentSeg.join(' '));

  const missingCount = points.filter((p) => p.value === null).length;
  const activePoint = selectedIdx !== null ? points[selectedIdx] : null;
  const tickStep = Math.max(1, Math.floor(points.length / 6));

  return (
    <div className="glass-card rounded-3xl p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            断线处表示当日未记录（不按 0 计算）· 共 {missingCount} 天无记录
          </p>
        </div>
        {activePoint && (
          <div className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-200">
            {formatMonthDay(activePoint.dateKey)}：
            <span className={privacyBlur ? 'privacy-blur' : ''}>
              {activePoint.value !== null ? `${activePoint.value} ${unit}` : '未记录'}
            </span>
            {secondaryLabel && activePoint.secondaryValue !== null && activePoint.secondaryValue !== undefined && (
              <span className="ml-2 text-slate-500 dark:text-slate-400">
                {secondaryLabel} {activePoint.secondaryValue}
              </span>
            )}
          </div>
        )}
      </div>

      <div className={privacyBlur ? 'privacy-blur' : ''}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label={`${title}变化趋势图`}
        >
          {/* Horizontal gridlines */}
          {[0, 0.5, 1].map((ratio) => {
            const val = Math.round(yMax * ratio);
            const y = getY(val);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeDasharray={ratio === 0 ? undefined : '4 4'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px]"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Personal Baseline Band (P25 - P75) */}
          {baselineBand && (
            <rect
              x={padLeft}
              y={getY(baselineBand[1])}
              width={plotW}
              height={Math.max(2, getY(baselineBand[0]) - getY(baselineBand[1]))}
              fill={accentColor}
              fillOpacity={0.1}
            />
          )}

          {/* Goal Reference Line */}
          {goalLine !== undefined && goalLine <= yMax && (
            <g>
              <line
                x1={padLeft}
                y1={getY(goalLine)}
                x2={width - padRight}
                y2={getY(goalLine)}
                stroke="#0d9488"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />
              {goalLabel && (
                <text
                  x={width - padRight}
                  y={getY(goalLine) - 5}
                  textAnchor="end"
                  className="fill-teal-600 text-[10px] font-medium dark:fill-teal-400"
                >
                  {goalLabel}
                </text>
              )}
            </g>
          )}

          {/* Secondary bars (e.g., nocturia) */}
          {secondaryColor &&
            points.map((p, idx) => {
              if (!p.secondaryValue) return null;
              const x = getX(idx);
              const y = getY(p.secondaryValue);
              const barW = Math.max(4, Math.min(12, plotW / points.length - 2));
              return (
                <rect
                  key={`sec-${p.dateKey}`}
                  x={x - barW / 2}
                  y={y}
                  width={barW}
                  height={padTop + plotH - y}
                  rx={2}
                  fill={secondaryColor}
                  fillOpacity={0.55}
                />
              );
            })}

          {/* Disconnected line segments */}
          {segments.map((pts, i) => (
            <polyline
              key={i}
              fill="none"
              stroke={accentColor}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts}
            />
          ))}

          {/* Interactive points */}
          {points.map((p, idx) => {
            const x = getX(idx);
            const isSelected = selectedIdx === idx;
            return (
              <g key={p.dateKey}>
                {p.value !== null ? (
                  <circle
                    cx={x}
                    cy={getY(p.value)}
                    r={isSelected ? 5.5 : points.length > 35 ? 2.5 : 3.8}
                    fill={isSelected ? '#ffffff' : accentColor}
                    stroke={accentColor}
                    strokeWidth={isSelected ? 2.5 : 1}
                    className="cursor-pointer transition-all"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => setSelectedIdx(idx)}
                  />
                ) : (
                  <circle
                    cx={x}
                    cy={padTop + plotH}
                    r={2}
                    fill="none"
                    stroke="currentColor"
                    className="cursor-pointer text-slate-300 dark:text-slate-700"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => setSelectedIdx(idx)}
                  />
                )}
                {(idx % tickStep === 0 || idx === points.length - 1) && (
                  <text
                    x={x}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-slate-400 text-[10px]"
                  >
                    {formatMonthDay(p.dateKey)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accentColor }} />
          有记录日数据
        </span>
        {baselineBand && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-4 rounded-xs"
              style={{ backgroundColor: accentColor, opacity: 0.25 }}
            />
            个人基线区间 (P25–P75)
          </span>
        )}
        {secondaryColor && secondaryLabel && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-xs"
              style={{ backgroundColor: secondaryColor, opacity: 0.7 }}
            />
            {secondaryLabel}
          </span>
        )}
      </div>
    </div>
  );
};
