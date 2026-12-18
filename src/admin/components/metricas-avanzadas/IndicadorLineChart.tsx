import { useState } from 'react';
import type { IndicadorSeriePoint } from '../../interfaces/indicador.interface';
import { formatAnnoMes, formatValorIndicador } from './formatters';

interface Props {
  titulo: string;
  tipoValor: string;
  serie: IndicadorSeriePoint[];
  selectedAnnoMes: number | null;
  onSelectAnnoMes: (annoMes: number) => void;
  isLoading?: boolean;
}

export const IndicadorLineChart = ({
  titulo,
  tipoValor,
  serie,
  selectedAnnoMes,
  onSelectAnnoMes,
  isLoading = false,
}: Props) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 720;
  const height = 270;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const valores = serie.map((p) => Number(p.valor || 0));
  const rawMax = Math.max(...valores, 1);
  const yMax = rawMax <= 5 ? Math.max(Math.ceil(rawMax), 1) : Math.ceil(rawMax * 1.1);
  const yTicksCount = 5;
  const yTicks = Array.from({ length: yTicksCount + 1 }, (_, i) =>
    Math.round((yMax / yTicksCount) * i * 100) / 100
  );

  const getX = (idx: number) => {
    if (serie.length <= 1) return padLeft + chartW / 2;
    return padLeft + (idx / (serie.length - 1)) * chartW;
  };

  const getY = (val: number) => {
    if (yMax === 0) return padTop + chartH;
    return padTop + chartH - (val / yMax) * chartH;
  };

  const points = serie.map((p, idx) => ({
    x: getX(idx),
    y: getY(Number(p.valor || 0)),
    anno_mes: p.anno_mes,
    valor: Number(p.valor || 0),
  }));

  // Smooth cubic bezier path
  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const linePath = buildSmoothPath(points);
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${padTop + chartH} Z`
      : '';

  return (
    <div className="bg-card p-5 sm:p-6 rounded-2xl border border-border/80 shadow-xs flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="text-base font-bold text-foreground">{titulo || 'Indicador'}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Haz clic en un punto del gráfico o en una fila de la tabla para ver sus desgloses
          </p>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
          {tipoValor || 'CANTIDAD'}
        </span>
      </div>

      {isLoading ? (
        <div className="h-[260px] flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : serie.length === 0 ? (
        <div className="h-[260px] flex items-center justify-center text-xs text-muted-foreground">
          No hay datos disponibles para el rango seleccionado.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full min-w-[520px] h-auto select-none overflow-visible"
          >
            <defs>
              <linearGradient id="indicadorAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines & Y labels */}
            {yTicks.map((tick, i) => {
              const y = getY(tick);
              return (
                <g key={i}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity={0.08}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-muted-foreground text-[10px]"
                  >
                    {Number.isInteger(tick) ? tick : tick.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Vertical grid lines */}
            {points.map((pt, idx) => (
              <line
                key={`v-${idx}`}
                x1={pt.x}
                y1={padTop}
                x2={pt.x}
                y2={padTop + chartH}
                stroke="currentColor"
                strokeOpacity={0.05}
                strokeWidth={1}
              />
            ))}

            {/* Area fill */}
            {areaPath && <path d={areaPath} fill="url(#indicadorAreaGrad)" />}

            {/* Smooth line */}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#2563eb"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            )}

            {/* X-axis labels */}
            {points.map((pt, idx) => (
              <text
                key={`x-${idx}`}
                x={pt.x}
                y={height - 10}
                textAnchor="middle"
                className={`text-[9.5px] ${
                  Number(pt.anno_mes) === Number(selectedAnnoMes)
                    ? 'fill-blue-600 dark:fill-blue-400 font-bold'
                    : 'fill-muted-foreground'
                }`}
              >
                {formatAnnoMes(pt.anno_mes)}
              </text>
            ))}

            {/* Interactive data points */}
            {points.map((pt, idx) => {
              const isSelected = Number(pt.anno_mes) === Number(selectedAnnoMes);
              const isHovered = hoveredIdx === idx;
              return (
                <g
                  key={`pt-${pt.anno_mes}`}
                  className="cursor-pointer"
                  onClick={() => onSelectAnnoMes(Number(pt.anno_mes))}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  {/* Invisible larger hit area */}
                  <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />

                  {isSelected && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={8}
                      fill="#2563eb"
                      fillOpacity={0.2}
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected || isHovered ? 5.5 : 4}
                    fill={isSelected ? '#1d4ed8' : '#2563eb'}
                    stroke="#ffffff"
                    strokeWidth={1.5}
                  />

                  {(isHovered || isSelected) && (
                    <g transform={`translate(${pt.x}, ${Math.max(pt.y - 16, 14)})`}>
                      <rect
                        x={-36}
                        y={-14}
                        width={72}
                        height={18}
                        rx={5}
                        className="fill-foreground"
                      />
                      <text
                        x={0}
                        y={-2}
                        textAnchor="middle"
                        className="fill-background text-[10px] font-bold"
                      >
                        {formatValorIndicador(pt.valor, tipoValor)}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
