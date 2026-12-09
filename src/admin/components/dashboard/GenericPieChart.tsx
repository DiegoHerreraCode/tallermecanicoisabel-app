export interface GenericPieItem {
  label: string;
  count: number;
  color: string;
  bgDot: string;
}

interface Props {
  title: string;
  subtitle?: string;
  centerLabel?: string;
  items: GenericPieItem[];
  fechaDesde: string;
  fechaHasta: string;
  onFechaDesdeChange: (val: string) => void;
  onFechaHastaChange: (val: string) => void;
}

export const GenericPieChart = ({
  title,
  subtitle = 'Distribución cuantitativa',
  centerLabel = 'Total',
  items,
  fechaDesde,
  fechaHasta,
  onFechaDesdeChange,
  onFechaHastaChange,
}: Props) => {
  const totalCount = items.reduce((sum, s) => sum + s.count, 0);

  // Generar trazos SVG basados en ángulos acumulados
  let accumulatedAngle = 0;
  const radius = 64;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="bg-card p-6 rounded-2xl border border-border/80 shadow-xs flex flex-col justify-between h-full">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-foreground">{title}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
        </div>

        {/* Filtros Desde - Hasta */}
        <div className="flex items-center gap-2 text-xs flex-nowrap shrink-0 self-end sm:self-auto">
          <div className="flex items-center gap-1.5 bg-muted/40 border border-border/70 px-2.5 py-1.5 rounded-xl">
            <span className="text-muted-foreground font-medium text-[11px]">Desde</span>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => onFechaDesdeChange(e.target.value)}
              className="bg-transparent text-foreground text-xs font-semibold focus:outline-none cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-muted/40 border border-border/70 px-2.5 py-1.5 rounded-xl">
            <span className="text-muted-foreground font-medium text-[11px]">Hasta</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => onFechaHastaChange(e.target.value)}
              className="bg-transparent text-foreground text-xs font-semibold focus:outline-none cursor-pointer"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col sm:flex-row items-center justify-around gap-6">
        {/* Gráfico Donut/Pie con SVG nativo */}
        <div className="relative w-44 h-44 flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 160 160">
            {totalCount === 0 ? (
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="transparent"
                stroke="currentColor"
                strokeWidth="24"
                className="text-muted/40"
              />
            ) : (
              items.map((seg, i) => {
                const ratio = seg.count / totalCount;
                const strokeDasharray = `${ratio * circumference} ${circumference}`;
                const strokeDashoffset = -accumulatedAngle * circumference;
                accumulatedAngle += ratio;

                if (seg.count === 0) return null;

                return (
                  <circle
                    key={i}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth="24"
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-700 ease-out"
                  />
                );
              })
            )}
          </svg>

          {/* Centro del donut con total absoluto */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-extrabold text-foreground">{totalCount}</span>
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {centerLabel}
            </span>
          </div>
        </div>

        {/* Leyenda con valores numéricos absolutos */}
        <div className="grid grid-cols-1 gap-2 w-full max-w-xs max-h-48 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">
              Sin datos registrados
            </p>
          ) : (
            items.map((seg, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2 rounded-xl bg-muted/30 border border-border/50 text-xs font-medium"
              >
                <div className="flex items-center gap-2 truncate">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${seg.bgDot}`} />
                  <span className="text-muted-foreground truncate" title={seg.label}>
                    {seg.label}
                  </span>
                </div>
                <span className="font-bold text-foreground text-sm ml-2 shrink-0">
                  {seg.count}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
