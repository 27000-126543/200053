import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { RegionMetrics, Alert } from '@/types';

interface ApprovalNotification {
  action: string;
  workflow: any;
  message: string;
  timestamp?: number;
}

interface WebSocketState {
  connected: boolean;
  metrics: RegionMetrics[];
  latestAlerts: Alert[];
  approvalNotifications: ApprovalNotification[];
}

const initialState: WebSocketState = {
  connected: false,
  metrics: [],
  latestAlerts: [],
  approvalNotifications: [],
};

const websocketSlice = createSlice({
  name: 'websocket',
  initialState,
  reducers: {
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.connected = action.payload;
    },
    updateMetrics: (state, action: PayloadAction<RegionMetrics[]>) => {
      state.metrics = action.payload;
    },
    addAlert: (state, action: PayloadAction<Alert>) => {
      state.latestAlerts.unshift(action.payload);
      state.latestAlerts = state.latestAlerts.slice(0, 10);
    },
    addApprovalNotification: (state, action: PayloadAction<ApprovalNotification>) => {
      state.approvalNotifications.unshift({ ...action.payload, timestamp: Date.now() });
      state.approvalNotifications = state.approvalNotifications.slice(0, 20);
    },
    clearApprovalNotifications: (state) => {
      state.approvalNotifications = [];
    },
  },
});

export const { setConnected, updateMetrics, addAlert, addApprovalNotification, clearApprovalNotifications } = websocketSlice.actions;
export default websocketSlice.reducer;

let ws: WebSocket | null = null;

export const connectWebSocket = (dispatch: any) => {
  if (ws) {
    ws.close();
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws`;

  ws = new WebSocket(wsUrl);

  ws.onopen = () => {
    dispatch(setConnected(true));
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      if (data.type === 'metrics') {
        dispatch(updateMetrics(data.data));
      } else if (data.type === 'alert') {
        dispatch(addAlert(data.data));
      } else if (data.type === 'approval') {
        dispatch(addApprovalNotification(data.data));
      }
    } catch (e) {
      console.error('WebSocket message parse error:', e);
    }
  };

  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
    dispatch(setConnected(false));
  };

  ws.onclose = () => {
    dispatch(setConnected(false));
    setTimeout(() => connectWebSocket(dispatch), 3000);
  };
};

export const disconnectWebSocket = () => {
  if (ws) {
    ws.close();
    ws = null;
  }
};
