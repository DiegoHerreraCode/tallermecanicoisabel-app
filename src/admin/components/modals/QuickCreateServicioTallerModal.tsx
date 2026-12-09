import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { QuickCreateModal } from '@/components/ui/quick-create-modal';
import { LoadingOverlay } from '@/components/ui/loading-overlay';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { getTiposServiciosTallerAction } from '../../actions/get-tipos-servicios-taller.action';
import { getVariablesAction } from '../../actions/get-variables.action';
import { createUpdateServicioTallerAction } from '../../actions/create-update-servicio-taller.action';
import { QuickCreateTipoServicioModal } from './QuickCreateTipoServicioModal';
import type { ServicioTallerItem } from '../../interfaces/servicio-taller.interface';

interface QuickCreateServicioTallerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newServicio: ServicioTallerItem) => void;
  zIndex?: number;
}

export const QuickCreateServicioTallerModal: React.FC<QuickCreateServicioTallerModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  zIndex = 100,
}) => {
  const queryClient = useQueryClient();

  const { data: tiposServicios = [] } = useQuery({
    queryKey: ['tipos-servicios-taller-listado'],
    queryFn: getTiposServiciosTallerAction,
    enabled: isOpen,
  });

  const { data: variables = [] } = useQuery({
    queryKey: ['variables'],
    queryFn: getVariablesAction,
    enabled: isOpen,
  });

  const modoCalculo = useMemo(() => {
    const v = variables.find((item) => item.nombre === 'calculo_ganancia');
    return v?.valor === 'sobre_costo' ? 'sobre_costo' : 'sobre_venta';
  }, [variables]);

  const tiposServiciosOptions = useMemo(() => {
    return tiposServicios.map((t) => ({
      value: t.id_tipo_servicio_taller,
      label: t.nombre,
      searchText: t.nombre,
    }));
  }, [tiposServicios]);

  const [idTipoServicio, setIdTipoServicio] = useState<number | ''>('');
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [costo, setCosto] = useState<number | ''>('');
  const [porcentajeGanancia, setPorcentajeGanancia] = useState<number | ''>('');
  const [montoVenta, setMontoVenta] = useState<number | ''>('');
  const [utilidad, setUtilidad] = useState<number | ''>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCreateTipoOpen, setIsCreateTipoOpen] = useState(false);

  const recalcularDesdeCostoYPorcentaje = (c: number, pct: number) => {
    if (c <= 0) {
      setUtilidad('');
      return;
    }
    if (modoCalculo === 'sobre_costo') {
      const u = Number(((c * pct) / 100).toFixed(2));
      setUtilidad(u);
      setMontoVenta(Number((c + u).toFixed(2)));
    } else {
      const denom = 1 - pct / 100;
      const v = denom > 0 ? Number((c / denom).toFixed(2)) : c;
      setMontoVenta(v);
      setUtilidad(Number((v - c).toFixed(2)));
    }
  };

  const handleCostoChange = (val: string) => {
    const num = val === '' ? '' : Number(val);
    setCosto(num);
    if (num !== '' && porcentajeGanancia !== '' && Number(porcentajeGanancia) >= 0) {
      recalcularDesdeCostoYPorcentaje(Number(num), Number(porcentajeGanancia));
    }
  };

  const handlePorcentajeChange = (val: string) => {
    const num = val === '' ? '' : Number(val);
    setPorcentajeGanancia(num);
    if (costo !== '' && num !== '' && Number(costo) > 0) {
      recalcularDesdeCostoYPorcentaje(Number(costo), Number(num));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!idTipoServicio) {
      toast.warning('Por favor selecciona el tipo de servicio');
      return;
    }
    if (!nombre.trim()) {
      toast.warning('Por favor ingresa el nombre del servicio');
      return;
    }
    if (costo === '' || Number(costo) < 0) {
      toast.warning('Por favor ingresa un costo válido');
      return;
    }

    try {
      setIsSubmitting(true);
      const nuevo = await createUpdateServicioTallerAction({
        id_tipo_servicio_taller: Number(idTipoServicio),
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || undefined,
        costo: Number(costo),
        monto_venta: Number(montoVenta || costo),
        utilidad: Number(utilidad || 0),
        porcentaje_ganancia: Number(porcentajeGanancia || 0),
      });

      toast.success(`Servicio "${nuevo.nombre}" creado correctamente`);
      queryClient.invalidateQueries({ queryKey: ['servicios-taller-listado'] });

      setIdTipoServicio('');
      setNombre('');
      setDescripcion('');
      setCosto('');
      setPorcentajeGanancia('');
      setMontoVenta('');
      setUtilidad('');

      onSuccess(nuevo);
      onClose();
    } catch (error: any) {
      const msg = error?.response?.data?.message || 'Error al registrar el servicio';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <LoadingOverlay
        isLoading={isSubmitting}
        message="Guardando servicio del taller..."
        zIndex={zIndex + 50}
      />
      <QuickCreateModal
        isOpen={isOpen}
        onClose={onClose}
        title="Nuevo Servicio del Taller"
        description="Registra un nuevo servicio en el catálogo para usarlo de inmediato"
        zIndex={zIndex}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-foreground">
                Tipo de Servicio <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setIsCreateTipoOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Nuevo Tipo
              </button>
            </div>
            <SearchableSelect
              options={tiposServiciosOptions}
              value={idTipoServicio}
              onChange={(val) => setIdTipoServicio(val ? Number(val) : '')}
              placeholder="Selecciona un tipo de servicio..."
              searchPlaceholder="Buscar tipo de servicio..."
              emptyMessage="No se encontraron tipos de servicio"
              disabled={isSubmitting}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">
              Nombre del Servicio <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Cambio de Kit de Tiempo"
              required
              disabled={isSubmitting}
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-background border border-border/80 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 disabled:opacity-50"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">
              Descripción (Opcional)
            </label>
            <input
              type="text"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Detalles breves del servicio..."
              disabled={isSubmitting}
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-background border border-border/80 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 disabled:opacity-50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">
                Costo ($) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={costo}
                onChange={(e) => handleCostoChange(e.target.value)}
                placeholder="0.00"
                required
                disabled={isSubmitting}
                className="w-full px-3 py-2 text-sm rounded-xl bg-background border border-border/80 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">
                % Ganancia
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={porcentajeGanancia}
                onChange={(e) => handlePorcentajeChange(e.target.value)}
                placeholder="0"
                disabled={isSubmitting}
                className="w-full px-3 py-2 text-sm rounded-xl bg-background border border-border/80 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">
                Precio Venta ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={montoVenta}
                onChange={(e) => setMontoVenta(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="0.00"
                disabled={isSubmitting}
                className="w-full px-3 py-2 text-sm rounded-xl bg-background border border-border/80 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 disabled:opacity-50"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border/80">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-card border border-border/80 text-foreground hover:bg-accent transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              Guardar Servicio
            </button>
          </div>
        </form>
      </QuickCreateModal>

      <QuickCreateTipoServicioModal
        isOpen={isCreateTipoOpen}
        onClose={() => setIsCreateTipoOpen(false)}
        onSuccess={(nuevoTipo) => {
          setIdTipoServicio(nuevoTipo.id_tipo_servicio_taller);
        }}
        zIndex={zIndex + 20}
      />
    </>
  );
};
