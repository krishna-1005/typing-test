import { apiClient } from './api';
import type { ApiHealthResponse, ApiStatusResponse } from '../types';

export const healthService = {
  async getHealth(): Promise<ApiHealthResponse> {
    return apiClient<ApiHealthResponse>('/health');
  },

  async getStatus(): Promise<ApiStatusResponse> {
    return apiClient<ApiStatusResponse>('/status');
  },
};
