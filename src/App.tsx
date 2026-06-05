import React, { useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Badge, Dropdown, Button, Tag, List } from 'antd';
import {
  DashboardOutlined,
  ThunderboltOutlined,
  WarningOutlined,
  CloudOutlined,
  FileTextOutlined,
  SettingOutlined,
  BellOutlined,
  UserOutlined,
  DownOutlined,
  SwapOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { useSelector } from 'react-redux';
import { selectLatestAlerts, selectConnected, selectUser, selectAccessibleRegions, selectApprovalNotifications } from '@/store';
import { useGetUserQuery, useGetUsersQuery, useSwitchUserMutation } from '@/services/api';
import api from '@/services/api';
import { setUser } from '@/store';
import { useDispatch } from 'react-redux';
import { clearApprovalNotifications, disconnectWebSocket, connectWebSocket } from '@/services/websocket';
import Dashboard from '@/pages/Dashboard';
import Alerts from '@/pages/Alerts';
import Approvals from '@/pages/Approvals';
import Forecast from '@/pages/Forecast';
import Report from '@/pages/Report';
import UnitDetail from '@/pages/UnitDetail';
import { formatTime } from '@/utils/helpers';

const { Header, Sider, Content } = Layout;

const App: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const latestAlerts = useSelector(selectLatestAlerts);
  const connected = useSelector(selectConnected);
  const user = useSelector(selectUser);
  const accessibleRegions = useSelector(selectAccessibleRegions);
  const approvalNotifications = useSelector(selectApprovalNotifications);

  const { data: userData } = useGetUserQuery();
  const { data: users } = useGetUsersQuery();
  const [switchUser] = useSwitchUserMutation();

  useEffect(() => {
    if (userData) {
      dispatch(setUser(userData));
    }
  }, [userData, dispatch]);

  const allMenuItems = [
    { key: '/', icon: <DashboardOutlined />, label: '核心看板', requiredLevel: 'unit' },
    { key: '/alerts', icon: <WarningOutlined />, label: (
      <Badge count={latestAlerts.length} size="small" offset={[5, 0]}>预警中心</Badge>
    ), requiredLevel: 'unit' },
    { key: '/approvals', icon: <ThunderboltOutlined />, label: (
      <Badge count={approvalNotifications.length} size="small" offset={[5, 0]}>审批流程</Badge>
    ), requiredLevel: 'region' },
    { key: '/forecast', icon: <CloudOutlined />, label: '负荷预测', requiredLevel: 'region' },
    { key: '/report', icon: <FileTextOutlined />, label: '运营报告', requiredLevel: 'region' },
  ];

  const levelOrder = { group: 3, region: 2, unit: 1 };

  const menuItems = allMenuItems.filter(item => {
    if (!user) return true;
    const userLevel = levelOrder[user.permissionLevel] || 0;
    const requiredLevel = levelOrder[item.requiredLevel as keyof typeof levelOrder] || 0;
    return userLevel >= requiredLevel;
  }).map(({ requiredLevel, ...rest }) => rest);

  const userMenu = {
    items: [
      {
        key: 'info',
        label: (
          <div>
            <div style={{ fontWeight: 600 }}>{user?.name}</div>
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
              {user?.role === 'admin' ? '系统管理员' :
               user?.role === 'trader' ? '交易员' :
               user?.role === 'dispatcher' ? '调度主任' :
               user?.role === 'deputy_director' ? '调度副主任' : '市场总监'}
            </div>
            <div style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>
              权限级别: {user?.permissionLevel === 'group' ? '集团级' : user?.permissionLevel === 'region' ? '区域级' : '机组级'}
              {user?.permissionLevel !== 'group' && (
                <span> ({(user?.regions || []).join('、')})</span>
              )}
            </div>
          </div>
        ),
      },
      { type: 'divider' as const },
      { key: 'switch-label', label: <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>切换用户（测试权限）</span>, disabled: true },
      ...(users || []).map(u => ({
        key: `switch-${u.id}`,
        icon: u.id === user?.id ? <CheckCircleOutlined style={{ color: '#52c41a' }} /> : <UserOutlined />,
        label: `${u.name} (${u.role === 'admin' ? '管理员' : u.role === 'trader' ? '交易员' : u.role === 'dispatcher' ? '调度主任' : u.role === 'deputy_director' ? '副主任' : '总监'} · ${u.permissionLevel === 'group' ? '集团' : u.permissionLevel === 'region' ? '区域' : '机组'})`,
      })),
    ],
  };

  const handleUserMenuClick = async (key: string) => {
    if (key.startsWith('switch-')) {
      const userId = key.replace('switch-', '');
      try {
        const result = await switchUser(userId).unwrap();
        dispatch(setUser(result));
        dispatch(clearApprovalNotifications());
        dispatch(api.util.resetApiState());
        disconnectWebSocket();
        setTimeout(() => connectWebSocket(dispatch), 100);
      } catch (e) {
        console.error('Switch user failed:', e);
      }
    }
  };

  const notificationMenu = {
    items: [
      ...(approvalNotifications.length > 0
        ? [{ key: 'approval-header', label: <span style={{ fontWeight: 600 }}>审批通知</span>, disabled: true }]
        : []),
      ...approvalNotifications.slice(0, 3).map((n, i) => ({
        key: `approval-${i}`,
        label: (
          <div onClick={() => navigate('/approvals')} style={{ cursor: 'pointer' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {n.action === 'created' ? <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} /> :
               n.action === 'rejected' ? <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} /> :
               <CheckCircleOutlined style={{ color: '#52c41a' }} />}
              <span style={{ fontSize: 12, fontWeight: 500 }}>{n.message}</span>
            </div>
          </div>
        ),
      })),
      ...(latestAlerts.length > 0
        ? [{ key: 'alert-header', label: <span style={{ fontWeight: 600 }}>预警通知</span>, disabled: true }]
        : []),
      ...latestAlerts.slice(0, 3).map((alert, index) => ({
        key: String(index),
        label: (
          <div onClick={() => navigate('/alerts')} style={{ cursor: 'pointer' }}>
            <div style={{ fontSize: 12, fontWeight: 500 }}>
              <span className={`alert-badge ${alert.level}`}>
                {alert.level === 'level1' ? '一级预警' : '二级预警'}
              </span>
              <span style={{ marginLeft: 8 }}>{alert.region} - {alert.metric}</span>
            </div>
            <div style={{ fontSize: 11, color: 'rgba(0,0,0,0.45)', marginTop: 4 }}>
              当前值: {alert.value.toFixed(3)}, 阈值: {alert.threshold.toFixed(3)}
            </div>
          </div>
        ),
      })),
      { type: 'divider' as const },
      {
        key: 'clear',
        label: <span style={{ color: '#1890ff' }}>清除所有通知</span>,
      },
    ],
  };

  const totalNotifications = latestAlerts.length + approvalNotifications.length;

  return (
    <Layout className="app-layout">
      <Header className="app-header">
        <div className="app-logo">
          <div className="app-logo-icon">⚡</div>
          <span>全国电力现货市场交易与负荷预测分析平台</span>
        </div>
        <div className="user-info">
          <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
            <span className="connection-dot"></span>
            {connected ? '实时连接' : '连接断开'}
          </div>
          <Dropdown
            menu={{
              ...notificationMenu,
              onClick: ({ key }) => {
                if (key === 'clear') dispatch(clearApprovalNotifications());
              },
            }}
            trigger={['click']}
            placement="bottomRight"
          >
            <Badge count={totalNotifications} size="small">
              <Button
                type="text"
                icon={<BellOutlined style={{ color: 'white', fontSize: 18 }} />}
              />
            </Badge>
          </Dropdown>
          <Dropdown
            menu={{
              ...userMenu,
              onClick: ({ key }) => handleUserMenuClick(key),
            }}
            trigger={['click']}
            placement="bottomRight"
          >
            <div style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
              <div className="user-avatar">
                <UserOutlined />
              </div>
              <div style={{ color: 'white' }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{user?.name || '加载中...'}</div>
              </div>
              <DownOutlined style={{ color: 'rgba(255,255,255,0.65)', fontSize: 12 }} />
            </div>
          </Dropdown>
        </div>
      </Header>
      <Layout>
        <Sider
          width={200}
          style={{ background: 'white', borderRight: '1px solid #f0f0f0' }}
        >
          <Menu
            mode="inline"
            selectedKeys={[location.pathname]}
            style={{ height: '100%', borderRight: 0, paddingTop: 16 }}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
          />
        </Sider>
        <Content className="app-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/approvals" element={<Approvals />} />
            <Route path="/forecast" element={<Forecast />} />
            <Route path="/report" element={<Report />} />
            <Route path="/unit/:id" element={<UnitDetail />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
};

export default App;
