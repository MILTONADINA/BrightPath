import axios, { type AxiosRequestConfig } from 'axios';
import type { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { withProviderEgressDeadline } from './provider-egress-deadline.helper';

type BoundedConfig = AxiosRequestConfig & { timeout: number };

/** Axios buffers the body before settling; the signal remains live throughout. */
export const providerAxios = {
  get: <T = unknown>(url: string, config: BoundedConfig) =>
    withProviderEgressDeadline(config.timeout, (signal) =>
      axios.get<T>(url, { ...config, signal }),
    ),
  post: <T = unknown>(url: string, data: unknown, config: BoundedConfig) =>
    withProviderEgressDeadline(config.timeout, (signal) =>
      axios.post<T>(url, data, { ...config, signal }),
    ),
};

/** Keep Nest's observable cancellation and its injected HTTP transport intact. */
export const providerHttp = {
  get: <T = unknown>(http: HttpService, url: string, config: BoundedConfig) =>
    withProviderEgressDeadline(config.timeout, (signal) =>
      firstValueFrom(http.get<T>(url, { ...config, signal })),
    ),
  post: <T = unknown>(
    http: HttpService,
    url: string,
    data: unknown,
    config: BoundedConfig,
  ) =>
    withProviderEgressDeadline(config.timeout, (signal) =>
      firstValueFrom(http.post<T>(url, data, { ...config, signal })),
    ),
};
