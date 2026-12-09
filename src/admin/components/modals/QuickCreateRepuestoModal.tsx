import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { QuickCreateModal } from '@/components/ui/quick-create-modal';
import { LoadingOverlay } from '@/components/ui/loading-overlay';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { getMarcasRepuestosAction } from '../../actions/get-marcas-repuestos.action';
import { getVariablesAction } from '../../actions/get-variables.action';
import { createUpdateRepuestoAction } from '../../actions/create-update-repuesto.action';
import { QuickCreateMarcaRepuestoModal } from './QuickCreateMarcaRepuestoModal';
import type { RepuestoItem } from '../../interfaces/repuesto.interface';

interface QuickCreateRepuestoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newRepuesto: RepuestoItem) => void;
  zIndex?: number;
}

export const QuickCreateRepuestoModal: React.FC<QuickCreateRepuestoModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  zIndex = 100,
}) => {
  const queryClient = useQueryClient();

  const { data: marcas = [] } = useQuery({
    queryKey: ['marcas-repuestos-listado'],
    queryFn: getMarcasRepuestosAction,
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

  const marcasOptions = useMemo(() => {
    return marcas.map((m) => ({
      value: m.id_marca_repuesto,
      label: m.nombre,
      searchText: m.nombre,
    }));
  }, [marcas]);

  const [idMarcaRepuesto, setIdMarcaRepuesto] = useState<number | ''>('');
  const [nombreModelo, setNombreModelo] = useState('');
  const [ultimoCosto, setUltimoCosto] = useState<number | ''>('');
  const [porcentajeGanancia, setPorcentajeGanancia] = useState<number | ''>('');
  const [montoVenta, setMontoVenta] = useState<number | ''>('');
  const [utilidad, setUtilidad] = useState<number | ''>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCreateMarcaOpen, setIsCreateMarcaOpen] = useState(false);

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
    setUltimoCosto(num);
    if (num !== '' && porcentajeGanancia !== '' && Number(porcentajeGanancia) >= 0) {
      recalcularDesdeCostoYPorcentaje(Number(num), Number(porcentajeGanancia));
    }
  };

  const handlePorcentajeChange = (val: string) => {
    const num = val === '' ? '' : Number(val);
    setPorcentajeGanancia(num);
    if (ultimoCosto !== '' && num !== '' && Number(ultimoCosto) > 0) {
      recalcularDesdeCostoYPorcentaje(Number(ultimoCosto), Number(num));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!idMarcaRepuesto) {
      toast.warning('Por favor selecciona la marca del repuesto');
      return;
    }
    if (!nombreModelo.trim()) {
      toast.warning('Por favor ingresa el nombre / modelo del repuesto');
      return;
    }
    if (ultimoCosto === '' || Number(ultimoCosto) < 0) {
      toast.warning('Por favor ingresa un costo válido');
      return;
    }

    try {
      setIsSubmitting(true);
      const nuevo = await createUpdateRepuestoAction({
        id_marca_repuesto: Number(idMarcaRepuesto),
        nombre_modelo: nombreModelo.trim(),
        ultimo_costo_compra_unitario: Number(ultimoCosto),
        monto_venta: Number(montoVenta || ultimoCosto),
        utilidad: Number(utilidad || 0),
        porcentaje_ganancia: Number(porcentajeGanancia || 0),
      });

      toast.success(`Repuesto "${nuevo.nombre_modelo}" creado correctamente`);
      queryClient.invalidateQueries({ queryKey: ['repuestos-listado'] });

      setIdMarcaRepuesto('');
      setNombreModelo('');
      setUltimoCosto('');
      setPorcentajeGanancia('');
      setMontoVenta('');
      setUtilidad('');

      onSuccess(nuevo);
      onClose();
    } catch (error: any) {
      const msg = error?.response?.data?.message || 'Error al registrar el repuesto';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <LoadingOverlay
        isLoading={isSubmitting}
        message="Guardando repuesto..."
        zIndex={zIndex + 50}
      />
      <QuickCreateModal
        isOpen={isOpen}
        onClose={onClose}
        title="Nuevo Repuesto"
        description="Registra un nuevo repuesto en el catálogo para usarlo de inmediato"
        zIndex={zIndex}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-foreground">
                Marca del Repuesto <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setIsCreateMarcaOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Nueva Marca
              </button>
            </div>
            <SearchableSelect
              options={marcasOptions}
              value={idMarcaRepuesto}
              onChange={(val) => setIdMarcaRepuesto(val ? Number(val) : '')}
              placeholder="Selecciona una marca..."
              searchPlaceholder="Buscar marca de repuesto..."
              emptyMessage="No se encontraron marcas"
              disabled={isSubmitting}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">
              Nombre / Modelo del Repuesto <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={nombreModelo}
              onChange={(e) => setNombreModelo(e.target.value)}
              placeholder="Ej: Filtro de Aceite PH-3593"
              required
              disabled={isSubmitting}
              className="w-full px-3.5 py-2 text-sm rounded-xl bg-background border border-border/80 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 disabled:opacity-50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5">
                Costo Unitario ($) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={ultimoCosto}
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
              Guardar Repuesto
            </button>
          </div>
        </form>
      </QuickCreateModal>

      <QuickCreateMarcaRepuestoModal
        isOpen={isCreateMarcaOpen}
        onClose={() => setIsCreateMarcaOpen(false)}
        onSuccess={(nuevaMarca) => {
          setIdMarcaRepuesto(nuevaMarca.id_marca_repuesto);
        }}
        zIndex={zIndex + 20}
      />
    </>
  );
};
