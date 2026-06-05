import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { api } from '@/services/api';
import websocketReducer from '@/services/websocket';
import { Region, User } from '@/types';
import { REGIONS } from '@/utils/constants';

interface AppState {
  selectedRegion: Region | 'all';
  selectedDate: string;
  user: User | null;
  notifications: any[];
}

const initialState: AppState = {
  selectedRegion: 'all',
  selectedDate: new Date().toISOString().split('T')[0],
  user: null,
  notifications: [],
};

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    setSelectedRegion: (state, action: PayloadAction<Region | 'all'>) => {
      state.selectedRegion = action.payload;
    },
    setSelectedDate: (state, action: PayloadAction<string>) => {
      state.selectedDate = action.payload;
    },
    setUser: (state, action: PayloadAction<User | null>) => {
      state.user = action.payload;
    },
    addNotification: (state, action: PayloadAction<any>) => {
      state.notifications.unshift(action.payload);
      state.notifications = state.notifications.slice(0, 50);
    },
    clearNotification: (state, action: PayloadAction<string>) => {
      state.notifications = state.notifications.filter(n => n.id !== action.payload);
    },
  },
});

export const { setSelectedRegion, setSelectedDate, setUser, addNotification, clearNotification } = appSlice.actions;

export const store = configureStore({
  reducer: {
    app: appSlice.reducer,
    websocket: websocketReducer,
    [api.reducerPath]: api.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(api.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const selectSelectedRegion = (state: RootState) => state.app.selectedRegion;
export const selectSelectedDate = (state: RootState) => state.app.selectedDate;
export const selectUser = (state: RootState) => state.app.user;
export const selectMetrics = (state: RootState) => state.websocket.metrics;
export const selectConnected = (state: RootState) => state.websocket.connected;
export const selectLatestAlerts = (state: RootState) => state.websocket.latestAlerts;
export const selectApprovalNotifications = (state: RootState) => state.websocket.approvalNotifications;
export const selectAccessibleRegions = (state: RootState): (Region | 'all')[] => {
  const user = state.app.user;
  if (!user) return ['all'];
  if (user.permissionLevel === 'group') return ['all', ...REGIONS];
  return user.regions;
};
