import { apiClient } from '@/api/apiClient';
import type { ApiResponse } from '../interfaces/api-response.interface';
import type { IndicadorItem } from '../interfaces/indicador.interface';

export const getIndicadoresAction = async (): Promise<IndicadorItem[]> => {
  const { data } = await apiClient.get<ApiResponse<IndicadorItem[]>>('/indicadores');
  return data.data || [];
};
