import { useMemo } from 'react';
import type { IndicadorDesgloseItem } from '../../interfaces/indicador.interface';
import { formatValorIndicador } from './formatters';

interface Props {
  titulo: string;
  tipoValor: string;
  items: IndicadorDesgloseItem[];
  isLoading?: boolean;
}

export const IndicadorDesgloseBarCard = ({
  titulo,
  tipoValor,
  items,
  isLoading = false,
}: Props) => {
  // Top 10 categorías sin agrupar el resto en "Otros"
  const topItems = useMemo(() => {
    return items
      .map((it) => ({
        titulo: it.titulo || 'Sin especificar',
        valor: Number(it.valor || 0),
      }))
      .filter((it) => it.valor > 0)
      .slice(0, 10);
  }, [items]);

  const maxValor = useMemo(() => {
    return Math.max(...topItems.map((it) => it.valor), 1);
  }, [topItems]);

  return (
    <div className="bg-card p-5 sm:p-6 rounded-2xl border border-border/80 shadow-xs flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base font-bold text-foreground">{titulo}</h3>
        <span className="text-[11px] font-semibold text-muted-foreground">
          Top {topItems.length}
        </span>
      </div>

      {isLoading ? (
        <div className="h-52 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : topItems.length === 0 ? (
        <div className="h-52 flex items-center justify-center text-xs text-muted-foreground">
          No hay datos de desglose para el periodo seleccionado.
        </div>
      ) : (
        <div className="space-y-3">
          {topItems.map((item, idx) => {
            const pctWidth = Math.max(4, Math.round((item.valor / maxValor) * 100));
            return (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-medium text-foreground truncate">
                    {idx + 1}. {item.titulo}
                  </span>
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0">
                    {formatValorIndicador(item.valor, tipoValor)}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-muted/60 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-500 ease-out"
                    style={{ width: `${pctWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
