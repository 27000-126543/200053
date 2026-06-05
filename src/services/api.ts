import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { store } from '@/store';
import { selectUser } from '@/store';
import {
  Unit,
  Substation,
  MarketBid,
  DispatchOrder,
  RegionMetrics,
  Alert,
  ApprovalWorkflow,
  MaintenanceRecord,
  UnitOperationRecord,
  UnitOutputRecord,
  WeatherData,
  LoadForecast,
  GenerationForecast,
  Recommendation,
  WeeklyReport,
  User,
} from '@/types';

export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
    baseUrl: '/api',
    prepareHeaders: (headers) => {
      const state = store.getState();
      const user = selectUser(state);
      if (user?.id) {
        headers.set('x-user-id', user.id);
      }
      return headers;
    },
  }),
  tagTypes: ['Alerts', 'Approvals', 'Units', 'Bids'],
  endpoints: (builder) => ({
    getUser: builder.query<User, void>({
      query: () => '/user',
    }),
    getSummary: builder.query<any, void>({
      query: () => '/summary',
    }),
    getUnits: builder.query<Unit[], { region?: string; type?: string }>({
      query: (params) => ({ url: '/units', params }),
      providesTags: ['Units'],
    }),
    getUnit: builder.query<Unit, string>({
      query: (id) => `/units/${id}`,
    }),
    getUnitPowers: builder.query<any[], { region?: string }>({
      query: (params) => ({ url: '/unit-powers', params }),
    }),
    getSubstations: builder.query<Substation[], { region?: string }>({
      query: (params) => ({ url: '/substations', params }),
    }),
    getBusVoltages: builder.query<any[], void>({
      query: () => '/bus-voltages',
    }),
    getBids: builder.query<MarketBid[], { region?: string; limit?: number }>({
      query: (params) => ({ url: '/bids', params }),
      providesTags: ['Bids'],
    }),
    getDispatchOrders: builder.query<DispatchOrder[], { region?: string; limit?: number }>({
      query: (params) => ({ url: '/dispatch-orders', params }),
    }),
    getMetrics: builder.query<RegionMetrics[], { region?: string }>({
      query: (params) => ({ url: '/metrics', params }),
    }),
    getHistoricalMetrics: builder.query<RegionMetrics[], { region: string; days?: number }>({
      query: (params) => ({ url: '/historical-metrics', params }),
    }),
    getHistoricalOutput: builder.query<UnitOutputRecord[], { unitId?: string; days?: number }>({
      query: (params) => ({ url: '/historical-output', params }),
    }),
    getMaintenance: builder.query<MaintenanceRecord[], { unitId?: string; region?: string }>({
      query: (params) => ({ url: '/maintenance', params }),
    }),
    getOperationRecords: builder.query<UnitOperationRecord[], { unitId?: string; limit?: number }>({
      query: (params) => ({ url: '/operation-records', params }),
    }),
    getAlerts: builder.query<Alert[], { region?: string; level?: string; status?: string; limit?: number }>({
      query: (params) => ({ url: '/alerts', params }),
      providesTags: ['Alerts'],
    }),
    acknowledgeAlert: builder.mutation<Alert, string>({
      query: (id) => ({ url: `/alerts/${id}/acknowledge`, method: 'POST' }),
      invalidatesTags: ['Alerts'],
    }),
    resolveAlert: builder.mutation<Alert, string>({
      query: (id) => ({ url: `/alerts/${id}/resolve`, method: 'POST' }),
      invalidatesTags: ['Alerts'],
    }),
    getApprovals: builder.query<ApprovalWorkflow[], { region?: string; status?: string }>({
      query: (params) => ({ url: '/approvals', params }),
      providesTags: ['Approvals'],
    }),
    createApproval: builder.mutation<ApprovalWorkflow, Partial<ApprovalWorkflow>>({
      query: (body) => ({ url: '/approvals', method: 'POST', body }),
      invalidatesTags: ['Approvals'],
    }),
    confirmApproval: builder.mutation<ApprovalWorkflow, { id: string; comment?: string }>({
      query: ({ id, comment }) => ({ url: `/approvals/${id}/confirm`, method: 'POST', body: { comment } }),
      invalidatesTags: ['Approvals'],
    }),
    approveApproval: builder.mutation<ApprovalWorkflow, { id: string; comment?: string }>({
      query: ({ id, comment }) => ({ url: `/approvals/${id}/approve`, method: 'POST', body: { comment } }),
      invalidatesTags: ['Approvals', 'Alerts'],
    }),
    fileApproval: builder.mutation<ApprovalWorkflow, { id: string; comment?: string }>({
      query: ({ id, comment }) => ({ url: `/approvals/${id}/file`, method: 'POST', body: { comment } }),
      invalidatesTags: ['Approvals', 'Alerts'],
    }),
    rejectApproval: builder.mutation<ApprovalWorkflow, string>({
      query: (id) => ({ url: `/approvals/${id}/reject`, method: 'POST' }),
      invalidatesTags: ['Approvals'],
    }),
    getWeather: builder.query<WeatherData[], { region?: string; limit?: number }>({
      query: (params) => ({ url: '/weather', params }),
    }),
    uploadWeather: builder.mutation<any, FormData>({
      query: (formData) => ({
        url: '/weather/upload',
        method: 'POST',
        body: formData,
      }),
    }),
    getLoadForecast: builder.query<LoadForecast[], { region: string; hours?: number }>({
      query: (params) => ({ url: '/forecast/load', params }),
    }),
    getGenerationForecast: builder.query<GenerationForecast[], { region: string; hours?: number }>({
      query: (params) => ({ url: '/forecast/generation', params }),
    }),
    getRecommendations: builder.query<Recommendation[], { region?: string; type?: string }>({
      query: (params) => ({ url: '/recommendations', params }),
    }),
    getWeeklyReport: builder.query<WeeklyReport, { region?: string }>({
      query: (params) => ({ url: '/report/weekly', params }),
    }),
    getForecastR2: builder.query<Record<string, { load: number; generation: number }>, void>({
      query: () => '/forecast/r2',
    }),
    getUsers: builder.query<any[], void>({
      query: () => '/users',
    }),
    switchUser: builder.mutation<any, string>({
      query: (userId) => ({ url: '/users/switch', method: 'POST', body: { userId } }),
    }),
    getCapacityRanking: builder.query<any[], { region?: string; type?: string }>({
      query: (params) => ({ url: '/ranking/capacity', params }),
    }),
  }),
});

export const {
  useGetUserQuery,
  useGetSummaryQuery,
  useGetUnitsQuery,
  useGetUnitQuery,
  useGetUnitPowersQuery,
  useGetSubstationsQuery,
  useGetBusVoltagesQuery,
  useGetBidsQuery,
  useGetDispatchOrdersQuery,
  useGetMetricsQuery,
  useGetHistoricalMetricsQuery,
  useGetHistoricalOutputQuery,
  useGetMaintenanceQuery,
  useGetOperationRecordsQuery,
  useGetAlertsQuery,
  useAcknowledgeAlertMutation,
  useResolveAlertMutation,
  useGetApprovalsQuery,
  useCreateApprovalMutation,
  useConfirmApprovalMutation,
  useApproveApprovalMutation,
  useFileApprovalMutation,
  useRejectApprovalMutation,
  useGetWeatherQuery,
  useUploadWeatherMutation,
  useGetLoadForecastQuery,
  useGetGenerationForecastQuery,
  useGetRecommendationsQuery,
  useGetWeeklyReportQuery,
  useGetForecastR2Query,
  useGetUsersQuery,
  useSwitchUserMutation,
  useGetCapacityRankingQuery,
} = api;

export default api;
