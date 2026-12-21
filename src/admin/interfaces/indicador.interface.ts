export interface IndicadorDesgloseMeta {
  id_desglose: number;
  titulo: string;
}

export interface IndicadorItem {
  id_indicador: number;
  titulo: string;
  tipo_valor: string;
  tipo_grafica_desglose: string;
  desgloses: IndicadorDesgloseMeta[];
}

export interface IndicadorSeriePoint {
  anno_mes: number;
  valor: number | string;
}

export interface IndicadorSeriesResponse {
  id_indicador: number;
  titulo: string;
  tipo_valor: string;
  rango: {
    desde: number;
    hasta: number;
  };
  serie: IndicadorSeriePoint[];
}

export interface IndicadorDesgloseItem {
  id: number | string;
  titulo: string;
  valor: number | string;
  cantidad?: number;
}

export interface IndicadorDesgloseResponse {
  id_indicador: number;
  id_desglose: number;
  titulo: string;
  anno_mes: string | number;
  serie: IndicadorDesgloseItem[];
}
