import type { IndicadorSeriePoint } from '../../interfaces/indicador.interface';
import { formatAnnoMes, formatValorIndicador } from './formatters';

interface Props {
  serieReversed: IndicadorSeriePoint[];
  tipoValor: string;
  selectedAnnoMes: number | null;
  onSelectAnnoMes: (annoMes: number) => void;
  isLoading?: boolean;
}

export const IndicadorPeriodoTable = ({
  serieReversed,
  tipoValor,
  selectedAnnoMes,
  onSelectAnnoMes,
  isLoading = false,
}: Props) => {
  return (
    <div className="bg-card p-5 sm:p-6 rounded-2xl border border-border/80 shadow-xs flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/60 shrink-0">
        <h3 className="text-base font-bold text-foreground">Tabla: AnoMes - Valor</h3>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-muted text-muted-foreground border border-border/60">
          {serieReversed.length} {serieReversed.length === 1 ? 'mes' : 'meses'}
        </span>
      </div>

      <div className="mt-3 flex-1 overflow-y-auto max-h-[260px] pr-1">
        {isLoading ? (
          <div className="h-[220px] flex items-center justify-center">
            <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-blue-600" />
          </div>
        ) : serieReversed.length === 0 ? (
          <div className="h-[220px] flex items-center justify-center text-xs text-muted-foreground">
            Sin registros en el rango.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="sticky top-0 bg-card z-10">
              <tr className="border-b border-border/80 text-muted-foreground font-semibold text-xs">
                <th className="py-2 px-3">AnoMes</th>
                <th className="py-2 px-3 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {serieReversed.map((item) => {
                const isSelected = Number(item.anno_mes) === Number(selectedAnnoMes);
                return (
                  <tr
                    key={item.anno_mes}
                    onClick={() => onSelectAnnoMes(Number(item.anno_mes))}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-500/10 text-blue-700 dark:text-blue-300 font-bold'
                        : 'hover:bg-accent/50 text-foreground'
                    }`}
                  >
                    <td className="py-2.5 px-3">{formatAnnoMes(item.anno_mes)}</td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {formatValorIndicador(item.valor, tipoValor)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
