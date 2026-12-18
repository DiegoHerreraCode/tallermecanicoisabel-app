import { useState, useMemo } from 'react';
import { Link } from 'react-router';
import {
  ClipboardList,
  FileCheck2,
  RefreshCw,
  Gauge,
  BarChart3,
} from 'lucide-react';
import { useDashboardData } from '../../hooks/useDashboardData';
import { MetricCard } from '../../components/dashboard/MetricCard';
import { MonthlyOrdersBarChart } from '../../components/dashboard/MonthlyOrdersBarChart';
import { OrderStatusPieChart } from '../../components/dashboard/OrderStatusPieChart';
import {
  GenericPieChart,
  type GenericPieItem,
} from '../../components/dashboard/GenericPieChart';
import { EconomicMetricsCard } from '../../components/dashboard/EconomicMetricsCard';
import { DashboardCalendar } from '../../components/dashboard/DashboardCalendar';
import { RecentOrdersTable } from '../../components/dashboard/RecentOrdersTable';
import { QuickActionsTable } from '../../components/dashboard/QuickActionsTable';
import { Button } from '@/components/ui/button';

export const DashboardPage = () => {
  const {
    ordenes,
    ingresos,
    personal: _personal,
    presupuestos,
    pagosClientes,
    tiposOrdenes,
    tiposServicios,
    isLoading,
    refetchAll,
  } = useDashboardData();

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const defaultDesde = new Date(currentYear, currentMonth, 1)
    .toISOString()
    .split('T')[0];
  const defaultHasta = now.toISOString().split('T')[0];

  // Estados de rango de fechas (Desde / Hasta) para las gráficas de pastel
  const [pieFechaDesde, setPieFechaDesde] = useState<string>(defaultDesde);
  const [pieFechaHasta, setPieFechaHasta] = useState<string>(defaultHasta);
  const [serviciosFechaDesde, setServiciosFechaDesde] = useState<string>(defaultDesde);
  const [serviciosFechaHasta, setServiciosFechaHasta] = useState<string>(defaultHasta);
  const [ordenesFechaDesde, setOrdenesFechaDesde] = useState<string>(defaultDesde);
  const [ordenesFechaHasta, setOrdenesFechaHasta] = useState<string>(defaultHasta);

  // Mapa rápido de id_ingreso -> IngresoItem para verificar reingreso_por_falla
  const ingresosMap = useMemo(() => {
    const map = new Map<number, (typeof ingresos)[number]>();
    ingresos.forEach((ing) => map.set(ing.id_ingreso, ing));
    return map;
  }, [ingresos]);

  // Valor por defecto en formato "YYYY-MM" para los inputs type="month"
  const defaultMonthStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

  // Selector de mes individual para cada uno de los 2 cards
  const [selectedMonthCard1, setSelectedMonthCard1] = useState<string>(defaultMonthStr);
  const [selectedMonthCard2, setSelectedMonthCard2] = useState<string>(defaultMonthStr);

  // 1. Métrica Card 1: Órdenes creadas en el mes seleccionado y tiempo promedio de finalización
  const { ordenesCreadasMesCard1, promedioDiasFinalizacion, totalFinalizadasCard1 } = useMemo(() => {
    let m = currentMonth;
    let y = currentYear;
    if (selectedMonthCard1) {
      const parts = selectedMonthCard1.split('-');
      if (parts.length === 2) {
        y = parseInt(parts[0], 10);
        m = parseInt(parts[1], 10) - 1;
      }
    }

    // Órdenes creadas en el mes seleccionado (excluyendo anuladas para reflejar el volumen operativo real)
    const creadas = ordenes.filter((ord) => {
      if (!ord.fecha_creacion || ord.estado_operativo === 'anulada') return false;
      const d = new Date(ord.fecha_creacion);
      return d.getMonth() === m && d.getFullYear() === y;
    });

    // Órdenes creadas en el mes seleccionado que ya estén finalizadas
    const finalizadas = creadas.filter(
      (ord) => ord.estado_operativo === 'finalizada' && Boolean(ord.fecha_fin)
    );

    if (finalizadas.length === 0) {
      return {
        ordenesCreadasMesCard1: creadas.length,
        promedioDiasFinalizacion: null,
        totalFinalizadasCard1: 0,
      };
    }

    const totalDias = finalizadas.reduce((sum, ord) => {
      const inicio = new Date(ord.fecha_creacion).getTime();
      const fin = new Date(ord.fecha_fin!).getTime();
      const diffMs = Math.max(0, fin - inicio);
      const diffDias = diffMs / (1000 * 60 * 60 * 24);
      return sum + diffDias;
    }, 0);

    const promedio = Number((totalDias / finalizadas.length).toFixed(1));

    return {
      ordenesCreadasMesCard1: creadas.length,
      promedioDiasFinalizacion: promedio,
      totalFinalizadasCard1: finalizadas.length,
    };
  }, [ordenes, selectedMonthCard1, currentMonth, currentYear]);

  // 2. Métrica Card 2: % Cumplimiento y % Reingreso por Falla en el mes seleccionado
  // - % Cumplimiento: órdenes creadas en el mes seleccionado que estén finalizadas y donde fecha_fin <= fecha_fin_tentativa
  // - % Reingreso por falla: ingresos registrados en el mes seleccionado con reingreso_por_falla = true
  // Rangos de color:
  // - Cumplimiento: 0% a 25% rojo, >25% a 60% amarillo, >60% a 100% verde
  // - Reingreso por falla: 0% a 20% verde, >20% a 35% amarillo, >35% a 100% rojo
  const metricasCalidadMesActual = useMemo(() => {
    let m = currentMonth;
    let y = currentYear;
    if (selectedMonthCard2) {
      const parts = selectedMonthCard2.split('-');
      if (parts.length === 2) {
        y = parseInt(parts[0], 10);
        m = parseInt(parts[1], 10) - 1;
      }
    }

    // 2.1 Órdenes creadas en el mes seleccionado que se encuentren finalizadas (excluye anuladas)
    const ordenesCreadasMes = ordenes.filter((ord) => {
      if (!ord.fecha_creacion || ord.estado_operativo === 'anulada') return false;
      const d = new Date(ord.fecha_creacion);
      return d.getMonth() === m && d.getFullYear() === y;
    });

    const ordenesFinalizadasMes = ordenesCreadasMes.filter(
      (ord) => ord.estado_operativo === 'finalizada' && Boolean(ord.fecha_fin)
    );

    const totalFinalizadas = ordenesFinalizadasMes.length;
    let cumplimientoPct = 0;

    if (totalFinalizadas > 0) {
      const cumplidas = ordenesFinalizadasMes.filter((ord) => {
        if (!ord.fecha_fin_tentativa || !ord.fecha_fin) return false;
        const fFin = ord.fecha_fin.substring(0, 10);
        const fTentativa = ord.fecha_fin_tentativa.substring(0, 10);
        return fFin <= fTentativa;
      }).length;

      // Sin redondear para permitir decimales (hasta 2 decimales si no es entero)
      const rawPct = (cumplidas / totalFinalizadas) * 100;
      cumplimientoPct = Number(rawPct.toFixed(2));
    }

    // 2.2 Porcentaje de reingreso por falla: ingresos registrados en el mes seleccionado con reingreso_por_falla = true (excluye anulados)
    const ingresosMes = ingresos.filter((ing) => {
      if (!ing.fecha_ingreso || ing.estado === 'anulado') return false;
      const di = new Date(ing.fecha_ingreso);
      return di.getMonth() === m && di.getFullYear() === y;
    });

    const totalIngresos = ingresosMes.length;
    let reingresoFallaPct = 0;

    if (totalIngresos > 0) {
      const conFalla = ingresosMes.filter((ing) => Boolean(ing.reingreso_por_falla)).length;
      const rawPct = (conFalla / totalIngresos) * 100;
      reingresoFallaPct = Number(rawPct.toFixed(2));
    }

    // Formateadores visuales (evita .00 si es entero, ej. 100% o 16.67%)
    const formatPct = (val: number) => {
      return Number.isInteger(val) ? `${val}%` : `${val.toFixed(2)}%`;
    };

    // Colores dinámicos
    // Cumplimiento: 0 a 25 rojo, >25 a 60 amarillo, >60 a 100 verde
    let cumplimientoColorClass = 'text-emerald-600 dark:text-emerald-400';
    if (cumplimientoPct <= 25) {
      cumplimientoColorClass = 'text-rose-600 dark:text-rose-400';
    } else if (cumplimientoPct <= 60) {
      cumplimientoColorClass = 'text-amber-500 dark:text-amber-400';
    }

    // Reingreso por falla: 0 a 20 verde, >20 a 35 amarillo, >35 a 100 rojo
    let reingresoFallaColorClass = 'text-emerald-600 dark:text-emerald-400';
    if (reingresoFallaPct > 35) {
      reingresoFallaColorClass = 'text-rose-600 dark:text-rose-400';
    } else if (reingresoFallaPct > 20) {
      reingresoFallaColorClass = 'text-amber-500 dark:text-amber-400';
    }

    return {
      cumplimientoPct,
      reingresoFallaPct,
      cumplimientoFormatted: formatPct(cumplimientoPct),
      reingresoFallaFormatted: formatPct(reingresoFallaPct),
      cumplimientoColorClass,
      reingresoFallaColorClass,
      totalFinalizadas,
      totalCreadas: ordenesCreadasMes.length,
      totalIngresos,
    };
  }, [ordenes, ingresos, selectedMonthCard2, currentMonth, currentYear]);

  // 3. Métrica: Num de presupuestos pendientes (estado === 'pendiente')
  const presupuestosPendientes = presupuestos.filter(
    (p) => p.estado === 'pendiente'
  ).length;

  // 4. Gráfica de barras: Volumen mensual de órdenes (últimos 6 meses)
  const monthLabels = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
  ];
  const monthlyData = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(currentYear, currentMonth - i, 1);
    const mIndex = d.getMonth();
    const yVal = d.getFullYear();

    const count = ordenes.filter((ord) => {
      if (!ord.fecha_creacion || ord.estado_operativo === 'anulada') return false;
      const od = new Date(ord.fecha_creacion);
      return od.getMonth() === mIndex && od.getFullYear() === yVal;
    }).length;

    monthlyData.push({
      month: monthLabels[mIndex],
      total: count,
    });
  }

  // 5. Gráfica de pastel: Distribución por estados operativos de órdenes (con rango Desde - Hasta)
  const ordenesParaPie = useMemo(() => {
    const strDesde = pieFechaDesde ? pieFechaDesde.substring(0, 10) : '';
    const strHasta = pieFechaHasta ? pieFechaHasta.substring(0, 10) : '';

    return ordenes.filter((ord) => {
      if (!ord.fecha_creacion) return false;
      const ordDateStr = String(ord.fecha_creacion).substring(0, 10);
      if (strDesde && ordDateStr < strDesde) return false;
      if (strHasta && ordDateStr > strHasta) return false;
      return true;
    });
  }, [ordenes, pieFechaDesde, pieFechaHasta]);

  const pieData = useMemo(() => {
    return {
      en_espera: ordenesParaPie.filter((o) => o.estado_operativo === 'en_espera').length,
      en_proceso: ordenesParaPie.filter((o) => o.estado_operativo === 'en_proceso').length,
      finalizada: ordenesParaPie.filter((o) => o.estado_operativo === 'finalizada').length,
      anulada: ordenesParaPie.filter((o) => o.estado_operativo === 'anulada').length,
    };
  }, [ordenesParaPie]);

  const reingresoFallaOrdenesCount = useMemo(() => {
    return ordenesParaPie.filter((ord) => {
      const ing = ord.ingreso || (ord.id_ingreso ? ingresosMap.get(ord.id_ingreso) : undefined);
      return Boolean(ing?.reingreso_por_falla);
    }).length;
  }, [ordenesParaPie, ingresosMap]);

  // 6. Gráfica de pastel: Tipos de Servicios del Taller más solicitados
  const PALETTE_SERVICIOS = [
    { color: '#3b82f6', bgDot: 'bg-blue-500' },
    { color: '#10b981', bgDot: 'bg-emerald-500' },
    { color: '#f59e0b', bgDot: 'bg-amber-500' },
    { color: '#8b5cf6', bgDot: 'bg-purple-500' },
    { color: '#ec4899', bgDot: 'bg-pink-500' },
    { color: '#06b6d4', bgDot: 'bg-cyan-500' },
    { color: '#f97316', bgDot: 'bg-orange-500' },
    { color: '#6366f1', bgDot: 'bg-indigo-500' },
  ];

  const tiposServiciosData: GenericPieItem[] = useMemo(() => {
    // Filtrar órdenes por rango de fechas (excluyendo órdenes anuladas)
    const strDesde = serviciosFechaDesde ? serviciosFechaDesde.substring(0, 10) : '';
    const strHasta = serviciosFechaHasta ? serviciosFechaHasta.substring(0, 10) : '';

    const ordenesPeriodo = ordenes.filter((ord) => {
      if (!ord.fecha_creacion || ord.estado_operativo === 'anulada') return false;
      const ordDateStr = String(ord.fecha_creacion).substring(0, 10);
      if (strDesde && ordDateStr < strDesde) return false;
      if (strHasta && ordDateStr > strHasta) return false;
      return true;
    });

    // Contar servicios por tipo_servicio_taller
    const countsMap = new Map<string, number>();

    // Inicializar con los tipos de servicio conocidos si los hay
    tiposServicios.forEach((ts) => {
      countsMap.set(ts.nombre, 0);
    });

    ordenesPeriodo.forEach((ord) => {
      ord.servicios_taller?.forEach((st) => {
        const nombreTipo =
          st.servicio_taller?.tipo_servicio_taller?.nombre ||
          st.servicio_taller?.tipoServicioTaller?.nombre ||
          'Otros';
        countsMap.set(nombreTipo, (countsMap.get(nombreTipo) || 0) + 1);
      });
    });

    // Convertir a array ordenado descendentemente
    const entries = Array.from(countsMap.entries())
      .filter(([_, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);

    // Si todos están en 0, mostrar al menos las categorías con 0 si existen
    const finalEntries =
      entries.length > 0
        ? entries
        : tiposServicios.slice(0, 4).map((ts) => [ts.nombre, 0] as [string, number]);

    return finalEntries.map(([label, count], idx) => {
      const palette = PALETTE_SERVICIOS[idx % PALETTE_SERVICIOS.length];
      return {
        label,
        count,
        color: palette.color,
        bgDot: palette.bgDot,
      };
    });
  }, [
    ordenes,
    tiposServicios,
    serviciosFechaDesde,
    serviciosFechaHasta,
  ]);

  // 7. Gráfica de pastel: Tipos de Órdenes más solicitados
  const PALETTE_ORDENES = [
    { color: '#3b82f6', bgDot: 'bg-blue-500' },
    { color: '#10b981', bgDot: 'bg-emerald-500' },
    { color: '#f59e0b', bgDot: 'bg-amber-500' },
    { color: '#8b5cf6', bgDot: 'bg-purple-500' },
    { color: '#ec4899', bgDot: 'bg-pink-500' },
  ];

  const tiposOrdenesData: GenericPieItem[] = useMemo(() => {
    // Filtrar órdenes por rango de fechas (excluyendo órdenes anuladas)
    const strDesde = ordenesFechaDesde ? ordenesFechaDesde.substring(0, 10) : '';
    const strHasta = ordenesFechaHasta ? ordenesFechaHasta.substring(0, 10) : '';

    const ordenesPeriodo = ordenes.filter((ord) => {
      if (!ord.fecha_creacion || ord.estado_operativo === 'anulada') return false;
      const ordDateStr = String(ord.fecha_creacion).substring(0, 10);
      if (strDesde && ordDateStr < strDesde) return false;
      if (strHasta && ordDateStr > strHasta) return false;
      return true;
    });

    const countsMap = new Map<string, number>();

    // Inicializar con los tipos de orden disponibles
    tiposOrdenes.forEach((to) => {
      countsMap.set(to.nombre, 0);
    });

    ordenesPeriodo.forEach((ord) => {
      const nombreTipo =
        ord.tipo_orden?.nombre ||
        tiposOrdenes.find((to) => to.id_tipo_orden === ord.id_tipo_orden)
          ?.nombre ||
        'Otro';
      countsMap.set(nombreTipo, (countsMap.get(nombreTipo) || 0) + 1);
    });

    const entries = Array.from(countsMap.entries())
      .filter(([_, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);

    const finalEntries =
      entries.length > 0
        ? entries
        : tiposOrdenes.slice(0, 4).map((to) => [to.nombre, 0] as [string, number]);

    return finalEntries.map(([label, count], idx) => {
      const palette = PALETTE_ORDENES[idx % PALETTE_ORDENES.length];
      return {
        label: label.charAt(0).toUpperCase() + label.slice(1),
        count,
        color: palette.color,
        bgDot: palette.bgDot,
      };
    });
  }, [
    ordenes,
    tiposOrdenes,
    ordenesFechaDesde,
    ordenesFechaHasta,
  ]);

  // 8. Calendario de fechas tentativas de finalización de órdenes
  // Se debe marcar si y solo si ese día hay una orden con estado_operativo != 'finalizada' o 'anulada' con esa fecha_fin_tentativa
  const ordenesParaCalendario = ordenes
    .filter(
      (o) =>
        o.fecha_fin_tentativa &&
        o.estado_operativo !== 'finalizada' &&
        o.estado_operativo !== 'anulada'
    )
    .map((o) => ({
      id_orden: o.id_orden,
      fecha_fin_tentativa: o.fecha_fin_tentativa,
    }));

  return (
    <div className="space-y-8 pb-10">
      {/* Título superior y botón de refresco */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            Panel Principal
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Monitoreo en tiempo real de operaciones, finanzas y actividades del Taller Mecánico Automotriz P&G
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Link
            to="/admin/metricas-avanzadas"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all cursor-pointer"
          >
            <BarChart3 size={15} />
            <span>Métricas Avanzadas</span>
          </Link>

          <Button
            onClick={refetchAll}
            variant="outline"
            size="sm"
            disabled={isLoading}
            className="flex items-center gap-1.5 rounded-xl shadow-xs cursor-pointer"
          >
            <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
            <span>{isLoading ? 'Actualizando...' : 'Actualizar Datos'}</span>
          </Button>
        </div>
      </div>

      {/* FILA 1: Cards con métricas relevantes (3 métricas según boceto) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        {/* CARD 1: Órdenes creadas en el mes seleccionado y tiempo promedio de finalización */}
        <div className="bg-card p-5 rounded-2xl border border-border/80 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Órdenes de Trabajo
            </span>
            {/* Selector de mes individual Card 1 */}
            <input
              type="month"
              value={selectedMonthCard1}
              onChange={(e) => setSelectedMonthCard1(e.target.value)}
              className="bg-muted/50 border border-border/70 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-foreground focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-3 flex-1 pr-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Órdenes Creadas
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                    {ordenesCreadasMesCard1}
                  </span>
                  <span className="text-[11px] text-muted-foreground font-medium">
                    (en el mes)
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-border/60">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Tiempo Prom. Finalización
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400 tracking-tight">
                    {promedioDiasFinalizacion !== null
                      ? `${promedioDiasFinalizacion} ${promedioDiasFinalizacion === 1 ? 'día' : 'días'}`
                      : 'N/A'}
                  </span>
                  <span className="text-[11px] text-muted-foreground font-medium">
                    ({totalFinalizadasCard1} de {ordenesCreadasMesCard1} finalizadas)
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl flex items-center justify-center shrink-0 bg-blue-500/10 text-blue-500 dark:bg-blue-500/20 self-start">
              <ClipboardList size={24} />
            </div>
          </div>
        </div>

        {/* CARD 2: % Cumplimiento y % Reingreso por Falla en el mes seleccionado */}
        <div className="bg-card p-5 rounded-2xl border border-border/80 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Calidad y Cumplimiento
            </span>
            {/* Selector de mes individual Card 2 */}
            <input
              type="month"
              value={selectedMonthCard2}
              onChange={(e) => setSelectedMonthCard2(e.target.value)}
              className="bg-muted/50 border border-border/70 rounded-lg px-2 py-0.5 text-[11px] font-semibold text-foreground focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-3 flex-1 pr-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  % Cumplimiento
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${metricasCalidadMesActual.cumplimientoColorClass}`}>
                    {metricasCalidadMesActual.cumplimientoFormatted}
                  </span>
                  <span className="text-[11px] text-muted-foreground font-medium">
                    ({metricasCalidadMesActual.totalFinalizadas} de {metricasCalidadMesActual.totalCreadas} finalizadas)
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-border/60">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  % Reingreso por Falla
                </p>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${metricasCalidadMesActual.reingresoFallaColorClass}`}>
                    {metricasCalidadMesActual.reingresoFallaFormatted}
                  </span>
                  <span className="text-[11px] text-muted-foreground font-medium">
                    ({metricasCalidadMesActual.totalIngresos} ingresos)
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl flex items-center justify-center shrink-0 bg-indigo-500/10 text-indigo-500 dark:bg-indigo-500/20 self-start">
              <Gauge size={24} />
            </div>
          </div>
        </div>

        <MetricCard
          title="Presupuestos Pendientes"
          value={presupuestosPendientes}
          subtitle="Por aprobar o rechazar"
          icon={FileCheck2}
          color="bg-amber-500/10 text-amber-500 dark:bg-amber-500/20"
        />
      </section>

      {/* FILA 2: Gráficas (Barras y Pastel) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MonthlyOrdersBarChart
          title="Volumen Mensual de Órdenes"
          data={monthlyData}
        />

        <OrderStatusPieChart
          title="Distribución de Estados Operativos"
          data={pieData}
          reingresoFallaCount={reingresoFallaOrdenesCount}
          fechaDesde={pieFechaDesde}
          fechaHasta={pieFechaHasta}
          onFechaDesdeChange={setPieFechaDesde}
          onFechaHastaChange={setPieFechaHasta}
        />
      </section>

      {/* FILA 3: Gráficas de Pastel Adicionales (Tipos de Servicios y Tipos de Órdenes) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GenericPieChart
          title="Tipos de Servicios del Taller Más Solicitados"
          subtitle="Frecuencia de servicios solicitados en órdenes"
          centerLabel="Servicios"
          items={tiposServiciosData}
          fechaDesde={serviciosFechaDesde}
          fechaHasta={serviciosFechaHasta}
          onFechaDesdeChange={setServiciosFechaDesde}
          onFechaHastaChange={setServiciosFechaHasta}
        />

        <GenericPieChart
          title="Tipos de Órdenes Más Solicitadas"
          subtitle="Frecuencia por categoría de orden de trabajo"
          centerLabel="Órdenes"
          items={tiposOrdenesData}
          fechaDesde={ordenesFechaDesde}
          fechaHasta={ordenesFechaHasta}
          onFechaDesdeChange={setOrdenesFechaDesde}
          onFechaHastaChange={setOrdenesFechaHasta}
        />
      </section>

      {/* FILA 4: Métricas Económicas con selector de fecha & Calendario de fechas tentativas */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <EconomicMetricsCard
          pagos={pagosClientes}
          ordenes={ordenes}
        />

        <DashboardCalendar
          title="Calendario de Fechas Tentativas de Finalización de Órdenes"
          subtitle="Compromisos de entrega operativa programados"
          orders={ordenesParaCalendario}
        />
      </section>

      {/* FILA 5: Tabla con las 5 órdenes más recientes & Accesos Rápidos */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RecentOrdersTable ordenes={ordenes} />
        <QuickActionsTable />
      </section>
    </div>
  );
};

export default DashboardPage;
