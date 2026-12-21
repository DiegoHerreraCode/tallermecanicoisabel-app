import { useState, useMemo, useEffect } from 'react';
import { useQuery, useQueries } from '@tanstack/react-query';
import { toast } from 'sonner';
import { RefreshCw } from 'lucide-react';
import { getIndicadoresAction } from '../../actions/get-indicadores.action';
import { getIndicadorSeriesAction } from '../../actions/get-indicador-series.action';
import { getIndicadorDesgloseDatosAction } from '../../actions/get-indicador-desglose-datos.action';
import { IndicadorLineChart } from '../../components/metricas-avanzadas/IndicadorLineChart';
import { IndicadorPeriodoTable } from '../../components/metricas-avanzadas/IndicadorPeriodoTable';
import { IndicadorDesgloseDonutCard } from '../../components/metricas-avanzadas/IndicadorDesgloseDonutCard';
import { IndicadorDesgloseBarCard } from '../../components/metricas-avanzadas/IndicadorDesgloseBarCard';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { formatAnnoMes } from '../../components/metricas-avanzadas/formatters';

const getDefaultPeriodos = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return {
    desde: `${year - 1}${month}`,
    hasta: `${year}${month}`,
  };
};

export const MetricasAvanzadasPage = () => {
  const defaults = useMemo(() => getDefaultPeriodos(), []);

  const [selectedIndicadorId, setSelectedIndicadorId] = useState<number | null>(null);
  const [desdeInput, setDesdeInput] = useState<string>(defaults.desde);
  const [hastaInput, setHastaInput] = useState<string>(defaults.hasta);
  const [appliedDesde, setAppliedDesde] = useState<string>(defaults.desde);
  const [appliedHasta, setAppliedHasta] = useState<string>(defaults.hasta);
  const [selectedAnnoMes, setSelectedAnnoMes] = useState<number | null>(null);

  // 1. Primer fetch: listado de indicadores activos con sus desgloses
  const { data: indicadores = [], isLoading: isLoadingIndicadores } = useQuery({
    queryKey: ['indicadores-listado'],
    queryFn: getIndicadoresAction,
  });

  // Auto-seleccionar el primer indicador al cargar
  useEffect(() => {
    if (indicadores.length > 0 && selectedIndicadorId === null) {
      setSelectedIndicadorId(indicadores[0].id_indicador);
    }
  }, [indicadores, selectedIndicadorId]);

  const selectedIndicador = useMemo(() => {
    return indicadores.find((ind) => ind.id_indicador === selectedIndicadorId) || null;
  }, [indicadores, selectedIndicadorId]);

  const indicadorOptions = useMemo(() => {
    return indicadores.map((ind) => ({
      value: ind.id_indicador,
      label: ind.titulo,
      searchText: `${ind.titulo} ${ind.tipo_valor}`,
    }));
  }, [indicadores]);

  const isBarrasDesglose = selectedIndicador?.tipo_grafica_desglose?.toLowerCase() === 'barras';
  const isPromedioIndicador = Boolean(
    selectedIndicador?.titulo?.toLowerCase().includes('promedio')
  );

  // 2. Fetch de la serie temporal del indicador seleccionado
  const {
    data: seriesResponse,
    isLoading: isLoadingSeries,
    isFetching: isFetchingSeries,
    refetch: refetchSeries,
  } = useQuery({
    queryKey: ['indicador-series', selectedIndicadorId, appliedDesde, appliedHasta],
    queryFn: () =>
      getIndicadorSeriesAction(selectedIndicadorId!, appliedDesde, appliedHasta),
    enabled: selectedIndicadorId !== null,
  });

  const serie = seriesResponse?.serie || [];

  // Arreglo invertido para la tabla (periodo más alto primero)
  const serieReversed = useMemo(() => {
    return [...serie].reverse();
  }, [serie]);

  // Auto-seleccionar el primer periodo de la tabla (periodo más alto) cuando cambia la serie
  useEffect(() => {
    if (serieReversed.length > 0) {
      setSelectedAnnoMes(Number(serieReversed[0].anno_mes));
    } else {
      setSelectedAnnoMes(null);
    }
  }, [serieReversed]);

  // 3. N fetches: desgloses del indicador y periodo actualmente seleccionado
  const desglosesMeta = selectedIndicador?.desgloses || [];

  const desgloseQueries = useQueries({
    queries: desglosesMeta.map((d) => ({
      queryKey: [
        'indicador-desglose',
        selectedIndicadorId,
        d.id_desglose,
        selectedAnnoMes,
      ],
      queryFn: () =>
        getIndicadorDesgloseDatosAction(
          selectedIndicadorId!,
          d.id_desglose,
          selectedAnnoMes!
        ),
      enabled: selectedIndicadorId !== null && selectedAnnoMes !== null,
    })),
  });

  const handleActualizar = () => {
    if (!/^\d{6}$/.test(desdeInput) || !/^\d{6}$/.test(hastaInput)) {
      toast.warning('Los periodos Desde y Hasta deben tener formato YYYYMM (6 dígitos).');
      return;
    }
    if (Number(desdeInput) > Number(hastaInput)) {
      toast.warning('El periodo Desde no puede ser mayor que Hasta.');
      return;
    }
    if (desdeInput === appliedDesde && hastaInput === appliedHasta) {
      refetchSeries();
    } else {
      setAppliedDesde(desdeInput);
      setAppliedHasta(hastaInput);
    }
  };

  return (
    <div className="space-y-6 pb-10 animate-fadeIn">
      {/* Barra superior de filtros */}
      <div className="bg-card p-4 sm:p-5 rounded-2xl border border-border/80 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-end gap-4">
          {/* Select de Indicador */}
          <div className="flex-1 min-w-0">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
              Indicador de Análisis
            </label>
            <SearchableSelect
              options={indicadorOptions}
              value={selectedIndicadorId}
              onChange={(val) => {
                if (val) setSelectedIndicadorId(Number(val));
              }}
              placeholder={
                isLoadingIndicadores
                  ? 'Cargando indicadores...'
                  : 'Seleccione un indicador...'
              }
              searchPlaceholder="Buscar indicador..."
              emptyMessage="No se encontraron indicadores"
              disabled={isLoadingIndicadores}
            />
          </div>

          {/* Desde (YYYYMM) */}
          <div className="flex flex-wrap sm:flex-nowrap items-end gap-3 shrink-0">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Desde (YYYYMM)
              </label>
              <input
                type="text"
                maxLength={6}
                value={desdeInput}
                onChange={(e) => setDesdeInput(e.target.value.replace(/\D/g, ''))}
                placeholder="202512"
                className="w-28 h-10 px-3 text-sm font-mono font-semibold text-center rounded-xl bg-background border border-border/80 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            {/* Hasta (YYYYMM) */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Hasta (YYYYMM)
              </label>
              <input
                type="text"
                maxLength={6}
                value={hastaInput}
                onChange={(e) => setHastaInput(e.target.value.replace(/\D/g, ''))}
                placeholder="202612"
                className="w-28 h-10 px-3 text-sm font-mono font-semibold text-center rounded-xl bg-background border border-border/80 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            {/* Botón Actualizar */}
            <button
              type="button"
              onClick={handleActualizar}
              disabled={isFetchingSeries || selectedIndicadorId === null}
              className="h-10 px-5 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isFetchingSeries ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
          </div>
        </div>
      </div>

      {/* Fila Principal: Gráfica de línea (8 cols) + Tabla AnoMes-Valor (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <IndicadorLineChart
            titulo={seriesResponse?.titulo || selectedIndicador?.titulo || ''}
            tipoValor={seriesResponse?.tipo_valor || selectedIndicador?.tipo_valor || 'cantidad'}
            serie={serie}
            selectedAnnoMes={selectedAnnoMes}
            onSelectAnnoMes={setSelectedAnnoMes}
            isLoading={isLoadingSeries}
          />
        </div>

        <div className="lg:col-span-4">
          <IndicadorPeriodoTable
            serieReversed={serieReversed}
            tipoValor={seriesResponse?.tipo_valor || selectedIndicador?.tipo_valor || 'cantidad'}
            selectedAnnoMes={selectedAnnoMes}
            onSelectAnnoMes={setSelectedAnnoMes}
            isLoading={isLoadingSeries}
          />
        </div>
      </div>

      {/* Sección de Desgloses del periodo seleccionado */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-foreground">
              Desglose del periodo seleccionado:{' '}
              <span className="text-blue-600 dark:text-blue-400">
                {selectedAnnoMes ? formatAnnoMes(selectedAnnoMes) : '—'}
              </span>
            </h2>
            {isPromedioIndicador && (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Promedio por categoría (el valor general de la gráfica es un promedio ponderado según la cantidad de registros).
              </p>
            )}
          </div>
          <span className="text-xs text-muted-foreground shrink-0">
            {isBarrasDesglose ? 'Top 10 categorías' : 'Top 10 categorías + Otros'}
          </span>
        </div>

        {desglosesMeta.length === 0 ? (
          <div className="bg-card p-8 rounded-2xl border border-border/80 text-center text-xs text-muted-foreground">
            Este indicador no tiene desgloses configurados.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {desglosesMeta.map((d, idx) => {
              const q = desgloseQueries[idx];
              const tipoVal =
                seriesResponse?.tipo_valor || selectedIndicador?.tipo_valor || 'cantidad';
              const items = q?.data?.serie || [];
              const loading = q?.isLoading;

              return isBarrasDesglose ? (
                <IndicadorDesgloseBarCard
                  key={d.id_desglose}
                  titulo={d.titulo}
                  tipoValor={tipoVal}
                  items={items}
                  isLoading={loading}
                  isPromedio={isPromedioIndicador}
                />
              ) : (
                <IndicadorDesgloseDonutCard
                  key={d.id_desglose}
                  titulo={d.titulo}
                  tipoValor={tipoVal}
                  items={items}
                  isLoading={loading}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MetricasAvanzadasPage;
