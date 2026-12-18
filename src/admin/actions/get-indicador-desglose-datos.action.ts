import { apiClient } from '@/api/apiClient';
import type { ApiResponse } from '../interfaces/api-response.interface';
import type { IndicadorDesgloseResponse } from '../interfaces/indicador.interface';

export const getIndicadorDesgloseDatosAction = async (
  idIndicador: number,
  idDesglose: number,
  annoMes: number | string
): Promise<IndicadorDesgloseResponse> => {
  const { data } = await apiClient.get<ApiResponse<IndicadorDesgloseResponse>>(
    `/indicadores/${idIndicador}/${idDesglose}/series-datos`,
    {
      params: { anno_mes: annoMes },
    }
  );
  return data.data;
};
