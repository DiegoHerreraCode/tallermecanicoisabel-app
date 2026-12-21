import { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Car,
  User,
  Calendar,
  Tag,
  Eye,
  FileSpreadsheet,
  AlertTriangle,
  DollarSign,
  Wrench,
  Package,
  Search,
} from 'lucide-react';
import { useAppNavigation } from '../../hooks/useAppNavigation';
import { getVehiculoByIdAction } from '../../actions/get-vehiculo-by-id.action';
import { getOrdenesAction } from '../../actions/get-ordenes.action';
import { getIngresosAction } from '../../actions/get-ingresos.action';
import { getTiposOrdenesAction } from '../../actions/get-tipos-ordenes.action';
import type { OrdenItem } from '../../interfaces/orden.interface';

export const VehiculoDetallePage = () => {
  const { id } = useParams<{ id: string }>();
  const { goBack } = useAppNavigation();

  // 1. Consultar información del vehículo
  const { data: vehiculo, isLoading: isLoadingVehiculo } = useQuery({
    queryKey: ['vehiculo-item', id],
    queryFn: () => getVehiculoByIdAction(id!),
    enabled: !!id,
  });

  // 2. Consultar todas las órdenes
  const { data: ordenes = [], isLoading: isLoadingOrdenes } = useQuery({
    queryKey: ['ordenes-listado'],
    queryFn: getOrdenesAction,
  });

  // 3. Consultar tipos de órdenes para mapear nombres
  const { data: tiposOrdenes = [] } = useQuery({
    queryKey: ['tipos-ordenes-listado'],
    queryFn: getTiposOrdenesAction,
  });

  // 3.1 Consultar ingresos para contar veces que llegó en grúa (ingresos no anulados)
  const { data: ingresos = [] } = useQuery({
    queryKey: ['ingresos-listado'],
    queryFn: getIngresosAction,
  });

  const vecesEnGrua = useMemo(() => {
    if (!id) return 0;
    const vehiculoIdNum = Number(id);
    return ingresos.filter(
      (ing) =>
        Number(ing.id_vehiculo) === vehiculoIdNum &&
        ing.estado !== 'anulado' &&
        Boolean(ing.llego_en_grua)
    ).length;
  }, [ingresos, id]);

  const tiposMap = useMemo(() => {
    const map = new Map<number, string>();
    tiposOrdenes.forEach((t) => map.set(t.id_tipo_orden, t.nombre));
    return map;
  }, [tiposOrdenes]);

  // 4. Filtrar y ordenar descendentemente por fecha_creacion las órdenes asociadas a este vehículo
  // La relación de una orden con un vehículo se realiza a través de orden.ingreso.id_vehiculo
  const ordenesVehiculo = useMemo(() => {
    if (!id) return [];
    const vehiculoIdNum = Number(id);

    const filtradas = ordenes.filter(
      (orden) => orden.ingreso && Number(orden.ingreso.id_vehiculo) === vehiculoIdNum && orden.estado_operativo !== 'anulada'
    );

    return filtradas.sort((a, b) => Number(b.id_orden) - Number(a.id_orden));
  }, [ordenes, id]);

  // Conteo de órdenes no anuladas en las que ha sido atendido el vehículo
  const numOrdenesValidas = useMemo(() => {
    return ordenesVehiculo.filter((o) => o.estado_operativo !== 'anulada').length;
  }, [ordenesVehiculo]);

  // 4.1 KPIs del Vehículo
  const kpisVehiculo = useMemo(() => {
    let inversionTotal = 0;
    let reingresosFalla = 0;
    let totalServicios = 0;
    let totalRepuestos = 0;

    ordenesVehiculo.forEach((o) => {
      inversionTotal += Number(o.monto_total || 0);
      if (o.ingreso?.reingreso_por_falla) {
        reingresosFalla += 1;
      }
      o.servicios_taller?.forEach((s) => {
        if (s.estado !== 'anulado') {
          totalServicios += Number(s.cantidad || 1);
        }
      });
      o.repuestos?.forEach((r) => {
        totalRepuestos += Number(r.cantidad || 1);
      });
    });

    const ultimaOrden = ordenesVehiculo[0];
    const ultimaFecha = ultimaOrden?.fecha_creacion
      ? ultimaOrden.fecha_creacion.substring(0, 10)
      : '—';
    const ultimoTipo = ultimaOrden
      ? ultimaOrden.tipo_orden?.nombre || tiposMap.get(ultimaOrden.id_tipo_orden) || ''
      : '';

    return {
      inversionTotal,
      reingresosFalla,
      totalServicios,
      totalRepuestos,
      ultimaFecha,
      ultimoTipo,
    };
  }, [ordenesVehiculo, tiposMap]);

  // 4.2 Resumen Agrupado por Ítem (Servicios Realizados y Repuestos Instalados)
  const [resumenTab, setResumenTab] = useState<'servicios' | 'repuestos'>('servicios');
  const [resumenSearch, setResumenSearch] = useState('');
  const [orderByFecha, setOrderByFecha] = useState(true);
  const [orderByCantidad, setOrderByCantidad] = useState(false);
  const [orderDesc, setOrderDesc] = useState(true);

  const handleToggleOrderFecha = () => {
    setOrderByFecha(true);
    setOrderByCantidad(false);
  };

  const handleToggleOrderCantidad = () => {
    setOrderByCantidad(true);
    setOrderByFecha(false);
  };

  const serviciosAgrupados = useMemo(() => {
    const map = new Map<
      number,
      {
        id: number;
        nombre: string;
        cantidadTotal: number;
        veces: number;
        ultimaFecha: string;
        ultimaOrdenId: number;
      }
    >();

    // ordenesVehiculo ya viene ordenado descendentemente por fecha_creacion
    ordenesVehiculo.forEach((o) => {
      const fecha = o.fecha_creacion ? o.fecha_creacion.substring(0, 10) : '—';
      o.servicios_taller?.forEach((s) => {
        if (s.estado === 'anulado') return;
        const idServ = s.id_servicio_taller;
        const nombre = s.servicio_taller?.nombre || `Servicio #${idServ}`;
        const cant = Number(s.cantidad || 1);
        const existing = map.get(idServ);
        if (!existing) {
          map.set(idServ, {
            id: idServ,
            nombre,
            cantidadTotal: cant,
            veces: 1,
            ultimaFecha: fecha,
            ultimaOrdenId: o.id_orden,
          });
        } else {
          existing.cantidadTotal += cant;
          existing.veces += 1;
        }
      });
    });

    const list = Array.from(map.values()).sort((a, b) => {
      if (orderByFecha) {
        const cmpFecha = a.ultimaFecha.localeCompare(b.ultimaFecha);
        const cmp = cmpFecha !== 0 ? cmpFecha : a.ultimaOrdenId - b.ultimaOrdenId;
        return orderDesc ? -cmp : cmp;
      }
      const cmpCant = a.cantidadTotal - b.cantidadTotal;
      return orderDesc ? -cmpCant : cmpCant;
    });
    const q = resumenSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((item) => item.nombre.toLowerCase().includes(q));
  }, [ordenesVehiculo, resumenSearch, orderByFecha, orderByCantidad, orderDesc]);

  const repuestosAgrupados = useMemo(() => {
    const map = new Map<
      number,
      {
        id: number;
        nombre: string;
        marca: string;
        cantidadTotal: number;
        totalGarantia: number;
        ultimaFecha: string;
        ultimaOrdenId: number;
      }
    >();

    ordenesVehiculo.forEach((o) => {
      const fecha = o.fecha_creacion ? o.fecha_creacion.substring(0, 10) : '—';
      o.repuestos?.forEach((r) => {
        const idRep = r.id_repuesto;
        const nombre = r.repuesto?.nombre_modelo || `Repuesto #${idRep}`;
        const marca = r.repuesto?.marca?.nombre || '';
        const cant = Number(r.cantidad || 1);
        const garantia = Number(r.cantidad_cubierta_garantia || 0);
        const existing = map.get(idRep);
        if (!existing) {
          map.set(idRep, {
            id: idRep,
            nombre,
            marca,
            cantidadTotal: cant,
            totalGarantia: garantia,
            ultimaFecha: fecha,
            ultimaOrdenId: o.id_orden,
          });
        } else {
          existing.cantidadTotal += cant;
          existing.totalGarantia += garantia;
        }
      });
    });

    const list = Array.from(map.values()).sort((a, b) => {
      if (orderByFecha) {
        const cmpFecha = a.ultimaFecha.localeCompare(b.ultimaFecha);
        const cmp = cmpFecha !== 0 ? cmpFecha : a.ultimaOrdenId - b.ultimaOrdenId;
        return orderDesc ? -cmp : cmp;
      }
      const cmpCant = a.cantidadTotal - b.cantidadTotal;
      return orderDesc ? -cmpCant : cmpCant;
    });
    const q = resumenSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.nombre.toLowerCase().includes(q) ||
        item.marca.toLowerCase().includes(q)
    );
  }, [ordenesVehiculo, resumenSearch, orderByFecha, orderByCantidad, orderDesc]);

  // Paginación para la tabla de órdenes del vehículo (máximo 7 por página)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;
  const totalPages = Math.ceil(ordenesVehiculo.length / itemsPerPage) || 1;
  const validCurrentPage = Math.min(currentPage, totalPages);

  const paginatedOrdenes = useMemo(() => {
    const startIndex = (validCurrentPage - 1) * itemsPerPage;
    return ordenesVehiculo.slice(startIndex, startIndex + itemsPerPage);
  }, [ordenesVehiculo, validCurrentPage, itemsPerPage]);

  // Helpers para clases de badges
  const getEstadoOperativoBadgeClass = (estado?: string) => {
    switch (estado) {
      case 'en_proceso':
        return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
      case 'finalizada':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      case 'anulada':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
      case 'en_espera':
      default:
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
    }
  };

  const getEstadoAdministrativoBadgeClass = (estado?: string) => {
    switch (estado) {
      case 'pagada':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      case 'parcialmente_pagada':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20';
      case 'pendiente_pago':
      default:
        return 'bg-muted text-muted-foreground border-border/80';
    }
  };

  if (isLoadingVehiculo) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 dark:border-blue-400" />
        <p className="text-sm text-muted-foreground animate-pulse">
          Cargando detalles del vehículo...
        </p>
      </div>
    );
  }

  if (!vehiculo) {
    return (
      <div className="bg-card p-8 rounded-2xl border border-border/80 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
        <h2 className="text-xl font-bold text-foreground">Vehículo no encontrado</h2>
        <p className="text-sm text-muted-foreground">
          No se encontró la información del vehículo solicitado.
        </p>
        <button
          onClick={() => goBack('/admin/vehiculos/listado')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground font-semibold text-xs cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver al listado
        </button>
      </div>
    );
  }

  const clienteNombre = vehiculo.cliente?.nombre || 'Sin cliente';
  const clienteCedula = vehiculo.cliente?.cedula || '';
  const modeloNombre = vehiculo.modelo?.nombre || 'N/A';
  const marcaNombre = vehiculo.modelo?.marca?.nombre || 'N/A';
  const tipoNombre = vehiculo.tipo_vehiculo?.nombre || 'N/A';

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12 animate-fadeIn">
      {/* 1. BARRA SUPERIOR */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-border/80">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2.5">
            <Car className="w-7 h-7 text-blue-600 dark:text-blue-400" />
            Vehículo Placa: {vehiculo.placa}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Información general del vehículo e historial de órdenes de trabajo asociadas
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => goBack('/admin/vehiculos/listado')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-card border border-border/80 text-foreground hover:bg-accent transition-all shadow-xs cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver
          </button>
        </div>
      </div>

      {/* 2. TARJETA DE DATOS DEL VEHÍCULO */}
      <div className="bg-card p-6 rounded-2xl border border-border/80 shadow-xs space-y-4">
        <h2 className="text-base font-bold text-foreground flex items-center gap-2 border-b border-border/60 pb-3">
          <Car className="w-5 h-5 text-blue-500" />
          Datos del Vehículo
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {/* Placa */}
          <div className="p-3.5 rounded-xl bg-background border border-border/80">
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
              Placa
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-sm font-bold bg-muted text-foreground border border-border/80 font-mono tracking-wider">
              {vehiculo.placa}
            </span>
          </div>

          {/* Año */}
          <div className="p-3.5 rounded-xl bg-background border border-border/80">
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
              Año
            </span>
            <span className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-blue-500" />
              {vehiculo.annio || '—'}
            </span>
          </div>

          {/* Marca / Modelo */}
          <div className="p-3.5 rounded-xl bg-background border border-border/80">
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
              Marca y Modelo
            </span>
            <div className="text-sm font-semibold text-foreground">
              {marcaNombre} - {modeloNombre}
            </div>
          </div>

          {/* Tipo de Vehículo */}
          <div className="p-3.5 rounded-xl bg-background border border-border/80">
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
              Tipo de Vehículo
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              <Tag className="w-3 h-3" />
              {tipoNombre}
            </span>
          </div>

          {/* Num Órdenes Atendidas (no anuladas) */}
          <div className="p-3.5 rounded-xl bg-background border border-border/80">
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
              Num Órdenes
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              {numOrdenesValidas} {numOrdenesValidas === 1 ? 'orden' : 'órdenes'}
            </span>
          </div>

          {/* Propietario / Cliente */}
          <div className="p-3.5 rounded-xl bg-background border border-border/80">
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
              Propietario
            </span>
            <div className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <User className="w-4 h-4 text-blue-500" />
              {clienteNombre}
            </div>
            {clienteCedula && (
              <span className="text-xs text-muted-foreground block mt-0.5">
                C.I. {clienteCedula}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2.1 KPIs DEL VEHÍCULO */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card p-4 rounded-2xl border border-border/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              Inversión Total Acumulada
            </span>
            <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 block">
              ${kpisVehiculo.inversionTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card p-4 rounded-2xl border border-border/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              Última Atención
            </span>
            <span className="text-xl font-extrabold text-foreground mt-1 block">
              {kpisVehiculo.ultimaFecha}
            </span>
            {kpisVehiculo.ultimoTipo && (
              <span className="text-xs text-muted-foreground capitalize">
                {kpisVehiculo.ultimoTipo}
              </span>
            )}
          </div>
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card p-4 rounded-2xl border border-border/80 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              Trabajos Aplicados
            </span>
            <span className="text-lg font-extrabold text-foreground mt-1 block">
              {kpisVehiculo.totalServicios} servicios
            </span>
            <span className="text-lg font-extrabold text-foreground mt-1 block">
              {kpisVehiculo.totalRepuestos} repuestos
            </span>
          </div>
          <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-500">
            <Wrench className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card p-4 rounded-2xl border border-border/80 shadow-xs grid grid-cols-2 divide-x divide-border/70">
          <div className="pr-3 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
              Reingresos por Falla
            </span>
            <span className={`text-2xl font-extrabold mt-1 block ${kpisVehiculo.reingresosFalla > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'}`}>
              {kpisVehiculo.reingresosFalla}
            </span>
          </div>

          <div className="pl-3 flex flex-col justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
              Ingresos en Grúa
            </span>
            <span className={`text-2xl font-extrabold mt-1 block ${vecesEnGrua > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>
              {vecesEnGrua}
            </span>
          </div>
        </div>
      </div>

      {/* 2.2 RESUMEN CONSOLIDADO AGRUPADO POR ÍTEM */}
      <div className="bg-card rounded-2xl border border-border/80 shadow-xs overflow-hidden p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/60 pb-3">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Wrench className="w-5 h-5 text-blue-500" />
              Resumen de Trabajos Realizados
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Vista consolidada de servicios y repuestos aplicados a este vehículo
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Switches de ordenamiento estilo iPhone */}
            <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-xl bg-muted/40 border border-border/60">
              {/* Switch 1: Ordenar por Fecha */}
              <button
                type="button"
                role="switch"
                aria-checked={orderByFecha}
                onClick={handleToggleOrderFecha}
                className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer select-none"
              >
                <span className="text-muted-foreground">Por Fecha</span>
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${orderByFecha ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                    }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${orderByFecha ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                  />
                </span>
              </button>

              {/* Switch 2: Ordenar por Cantidad */}
              <button
                type="button"
                role="switch"
                aria-checked={orderByCantidad}
                onClick={handleToggleOrderCantidad}
                className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer select-none"
              >
                <span className="text-muted-foreground">Por Cantidad</span>
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${orderByCantidad ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                    }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${orderByCantidad ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                  />
                </span>
              </button>

              <div className="h-4 w-px bg-border/80 hidden sm:block" />

              {/* Switch 3: Descendente / Ascendente */}
              <button
                type="button"
                role="switch"
                aria-checked={orderDesc}
                onClick={() => setOrderDesc((prev) => !prev)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-foreground cursor-pointer select-none"
              >
                <span className="text-muted-foreground">
                  {orderDesc ? 'Descendente' : 'Ascendente'}
                </span>
                <span
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${orderDesc ? 'bg-blue-500' : 'bg-muted-foreground/30'
                    }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-200 ${orderDesc ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                  />
                </span>
              </button>
            </div>

            {/* Buscador rápido */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Buscar servicio o repuesto..."
                value={resumenSearch}
                onChange={(e) => setResumenSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl bg-background border border-border/80 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 w-52"
              />
            </div>

            {/* Pestañas */}
            <div className="inline-flex rounded-xl bg-muted/50 p-1 border border-border/60">
              <button
                type="button"
                onClick={() => setResumenTab('servicios')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${resumenTab === 'servicios'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
                  }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                Servicios ({serviciosAgrupados.length})
              </button>
              <button
                type="button"
                onClick={() => setResumenTab('repuestos')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${resumenTab === 'repuestos'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
                  }`}
              >
                <Package className="w-3.5 h-3.5" />
                Repuestos ({repuestosAgrupados.length})
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
          {resumenTab === 'servicios' ? (
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-border/80 bg-muted/30 text-muted-foreground font-semibold">
                  <th className="py-2.5 px-4">Servicio</th>
                  <th className="py-2.5 px-4 text-center">Veces Realizado</th>
                  <th className="py-2.5 px-4 text-center">Última Fecha</th>
                  <th className="py-2.5 px-4 text-center">Última Orden</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {serviciosAgrupados.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-muted-foreground text-xs">
                      No se encontraron servicios.
                    </td>
                  </tr>
                ) : (
                  serviciosAgrupados.map((item) => (
                    <tr key={item.id} className="hover:bg-accent/40 transition-colors">
                      <td className="py-2.5 px-4 font-semibold text-foreground">{item.nombre}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                          {item.cantidadTotal} {item.cantidadTotal === 1 ? 'vez' : 'veces'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-center text-muted-foreground text-xs">
                        {item.ultimaFecha}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <Link
                          to={`/admin/taller/ordenes/${item.ultimaOrdenId}`}
                          className="font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          #{item.ultimaOrdenId}
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-border/80 bg-muted/30 text-muted-foreground font-semibold">
                  <th className="py-2.5 px-4">Repuesto</th>
                  <th className="py-2.5 px-4 text-center">Cantidad Instalada</th>
                  <th className="py-2.5 px-4 text-center">Última Fecha</th>
                  <th className="py-2.5 px-4 text-center">Última Orden</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {repuestosAgrupados.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-muted-foreground text-xs">
                      No se encontraron repuestos.
                    </td>
                  </tr>
                ) : (
                  repuestosAgrupados.map((item) => (
                    <tr key={item.id} className="hover:bg-accent/40 transition-colors">
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-foreground">{item.nombre}</span>
                        {item.marca && (
                          <span className="text-xs text-muted-foreground ml-1.5">({item.marca})</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                          {item.cantidadTotal}
                        </span>
                        {item.totalGarantia > 0 && (
                          <span className="ml-1.5 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            {item.totalGarantia} garantía
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-center text-muted-foreground text-xs">
                        {item.ultimaFecha}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <Link
                          to={`/admin/taller/ordenes/${item.ultimaOrdenId}`}
                          className="font-mono font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          #{item.ultimaOrdenId}
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* 3. TABLA DE ÓRDENES ASOCIADAS (Ordenadas descendentemente por fecha_creacion) */}
      <div className="bg-card rounded-2xl border border-border/80 shadow-xs overflow-hidden space-y-4 p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-blue-500" />
              Historial de Órdenes Asociadas
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Órdenes de trabajo vinculadas a este vehículo (ordenadas de más reciente a más antigua)
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            {ordenesVehiculo.length} {ordenesVehiculo.length === 1 ? 'orden' : 'órdenes'}
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border/80">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-border/80 bg-muted/30 text-muted-foreground font-semibold">
                <th scope="col" className="py-3 px-4 text-center">
                  Id Orden
                </th>
                <th scope="col" className="py-3 px-4 text-center">
                  Tipo de Orden
                </th>
                <th scope="col" className="py-3 px-4 text-center">
                  Fecha Creación
                </th>
                <th scope="col" className="py-3 px-4 text-center">
                  Estado Operativo
                </th>
                <th scope="col" className="py-3 px-4 text-center">
                  Estado Administrativo
                </th>
                <th scope="col" className="py-3 px-4 text-center">
                  Monto Total
                </th>
                <th scope="col" className="py-3 px-4 text-center">
                  Reingreso Falla
                </th>
                <th scope="col" className="py-3 px-4 text-center">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoadingOrdenes ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted-foreground">
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600" />
                      Cargando órdenes del vehículo...
                    </div>
                  </td>
                </tr>
              ) : paginatedOrdenes.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted-foreground">
                    <FileSpreadsheet className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
                    <p className="text-sm font-medium text-foreground">
                      No hay órdenes registradas para este vehículo
                    </p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                      Las órdenes de trabajo asociadas a los ingresos de este vehículo aparecerán listadas aquí.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedOrdenes.map((orden: OrdenItem) => {
                  const tipoOrdenNombre =
                    orden.tipo_orden?.nombre ||
                    tiposMap.get(orden.id_tipo_orden) ||
                    `Tipo #${orden.id_tipo_orden}`;
                  const fechaCreacionSolo = orden.fecha_creacion
                    ? orden.fecha_creacion.substring(0, 10)
                    : '—';
                  const montoTotal = Number(orden.monto_total || 0).toFixed(2);
                  const isFalla = Boolean(orden.ingreso?.reingreso_por_falla);

                  return (
                    <tr
                      key={orden.id_orden}
                      className="hover:bg-accent/40 transition-colors"
                    >
                      {/* Id Orden */}
                      <td className="py-3.5 px-4 font-mono font-bold text-foreground text-center">
                        #{orden.id_orden}
                      </td>

                      {/* Tipo de Orden */}
                      <td className="py-3.5 px-4 text-center font-medium capitalize text-foreground">
                        {tipoOrdenNombre}
                      </td>

                      {/* Fecha Creación */}
                      <td className="py-3.5 px-4 text-center text-foreground font-medium">
                        {fechaCreacionSolo}
                      </td>

                      {/* Estado Operativo */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getEstadoOperativoBadgeClass(
                            orden.estado_operativo
                          )}`}
                        >
                          {orden.estado_operativo}
                        </span>
                      </td>

                      {/* Estado Administrativo */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getEstadoAdministrativoBadgeClass(
                            orden.estado_administrativo
                          )}`}
                        >
                          {orden.estado_administrativo || 'pendiente_pago'}
                        </span>
                      </td>

                      {/* Monto Total */}
                      <td className="py-3.5 px-4 text-center font-bold text-foreground">
                        ${montoTotal}
                      </td>

                      {/* Reingreso Falla */}
                      <td className="py-3.5 px-4 text-center">
                        {isFalla ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            Sí
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">No</span>
                        )}
                      </td>

                      {/* Acciones: Ver detalle de la orden */}
                      <td className="py-3.5 px-4 text-center">
                        <Link
                          to={`/admin/taller/ordenes/${orden.id_orden}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-card border border-border/80 text-foreground hover:bg-accent transition-colors cursor-pointer shadow-2xs"
                          title="Ver Detalle de la orden"
                        >
                          <Eye className="w-3.5 h-3.5 text-blue-500" />
                          Ver Detalle
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación de la tabla de órdenes */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              disabled={validCurrentPage === 1}
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-card border border-border/80 text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Anterior
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => setCurrentPage(pageNum)}
                className={`w-8 h-8 text-xs font-semibold rounded-lg transition-all cursor-pointer ${validCurrentPage === pageNum
                  ? 'bg-blue-600 text-white shadow-sm font-bold'
                  : 'bg-card border border-border/80 text-foreground hover:bg-accent'
                  }`}
              >
                {pageNum}
              </button>
            ))}

            <button
              disabled={validCurrentPage === totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-card border border-border/80 text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Siguiente
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
