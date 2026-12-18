import { useMemo } from 'react';
import type { IndicadorDesgloseItem } from '../../interfaces/indicador.interface';
import { formatValorIndicador } from './formatters';

const DONUT_PALETTE = [
  { color: '#2563eb', bgDot: 'bg-blue-600' },
  { color: '#10b981', bgDot: 'bg-emerald-500' },
  { color: '#f59e0b', bgDot: 'bg-amber-500' },
  { color: '#8b5cf6', bgDot: 'bg-purple-500' },
  { color: '#ec4899', bgDot: 'bg-pink-500' },
  { color: '#06b6d4', bgDot: 'bg-cyan-500' },
  { color: '#f97316', bgDot: 'bg-orange-500' },
  { color: '#6366f1', bgDot: 'bg-indigo-500' },
  { color: '#14b8a6', bgDot: 'bg-teal-500' },
  { color: '#ef4444', bgDot: 'bg-rose-500' },
  { color: '#64748b', bgDot: 'bg-slate-500' },
];

interface Props {
  titulo: string;
  tipoValor: string;
  items: IndicadorDesgloseItem[];
  isLoading?: boolean;
}

export const IndicadorDesgloseDonutCard = ({
  titulo,
  tipoValor,
  items,
  isLoading = false,
}: Props) => {
  // Agrupar Top 10 + Otros
  const segments = useMemo(() => {
    const valid = items
      .map((it) => ({
        titulo: it.titulo || 'Sin especificar',
        valor: Number(it.valor || 0),
      }))
      .filter((it) => it.valor > 0);

    const top10 = valid.slice(0, 10);
    const rest = valid.slice(10);
    if (rest.length > 0) {
      const otrosSum = rest.reduce((acc, r) => acc + r.valor, 0);
      top10.push({ titulo: 'Otros', valor: otrosSum });
    }

    return top10.map((seg, idx) => {
      const pal = DONUT_PALETTE[idx % DONUT_PALETTE.length];
      return {
        ...seg,
        color: pal.color,
        bgDot: pal.bgDot,
      };
    });
  }, [items]);

  const total = segments.reduce((sum, s) => sum + s.valor, 0);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let accumulatedAngle = 0;

  return (
    <div className="bg-card p-5 sm:p-6 rounded-2xl border border-border/80 shadow-xs flex flex-col justify-between h-full">
      <h3 className="text-base font-bold text-foreground mb-4">{titulo}</h3>

      {isLoading ? (
        <div className="h-52 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : segments.length === 0 || total === 0 ? (
        <div className="h-52 flex items-center justify-center text-xs text-muted-foreground">
          No hay datos de desglose para el periodo seleccionado.
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5">
          {/* Donut SVG */}
          <div className="relative w-44 h-44 flex items-center justify-center shrink-0">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 160 160">
              {segments.map((seg, i) => {
                const ratio = seg.valor / total;
                const strokeDasharray = `${ratio * circumference} ${circumference}`;
                const strokeDashoffset = -accumulatedAngle * circumference;
                accumulatedAngle += ratio;

                return (
                  <circle
                    key={i}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth="26"
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-500 ease-out"
                  />
                );
              })}
            </svg>
          </div>

          {/* Leyenda */}
          <div className="w-full space-y-2 pt-2 border-t border-border/50">
            {segments.map((seg, idx) => {
              const pct = total > 0 ? ((seg.valor / total) * 100).toFixed(1) : '0.0';
              return (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${seg.bgDot}`} />
                    <span className="text-foreground font-medium truncate">{seg.titulo}</span>
                  </div>
                  <span className="text-muted-foreground font-mono shrink-0">
                    {formatValorIndicador(seg.valor, tipoValor)} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
