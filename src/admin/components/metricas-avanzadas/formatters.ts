const MESES_CORTOS = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

export const formatAnnoMes = (annoMes: number | string): string => {
  const str = String(annoMes);
  if (str.length !== 6) return str;
  const year = str.slice(0, 4);
  const monthIdx = parseInt(str.slice(4, 6), 10) - 1;
  const monthName = MESES_CORTOS[monthIdx] || str.slice(4, 6);
  return `${monthName} - ${year}`;
};

export const formatValorIndicador = (valor: number | string, tipoValor?: string): string => {
  const num = Number(valor || 0);
  if (tipoValor === 'moneda' || tipoValor === 'monto') {
    return `$${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (tipoValor === 'porcentaje') {
    return `${num.toFixed(1)}%`;
  }
  if (Number.isInteger(num)) {
    return num.toLocaleString('en-US');
  }
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
