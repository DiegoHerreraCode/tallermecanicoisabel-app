import { apiClient } from '@/api/apiClient';
import type { ApiResponse } from '../interfaces/api-response.interface';
import type { IndicadorSeriesResponse } from '../interfaces/indicador.interface';

export const getIndicadorSeriesAction = async (
  idIndicador: number,
  desde: string | number,
  hasta: string | number
): Promise<IndicadorSeriesResponse> => {
  const { data } = await apiClient.get<ApiResponse<IndicadorSeriesResponse>>(
    `/indicadores/${idIndicador}/series-datos`,
    {
      params: { desde, hasta },
    }
  );
  return data.data;
};
