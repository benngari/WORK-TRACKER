import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { setMode, useAppMode } from '../utils/appMode.js';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import BottomBar from './BottomBar.jsx';

const getModeNow = () => {
  try { return localStorage.getItem('wt_mode') === 'casual' ? 'casual' : 'normal'; } catch (e) { return 'normal'; }
};

const titles = {
  '/': 'Dashboard',
  '/clients': 'Clients / Companies',
  '/sites': 'Sites & Locations',
  '/jobs': 'Jobs',
  '/attendance': 'Attendance History',
  '/ledger': 'Payment Ledger',
  '/mpesa': 'Payments',
  '/outstanding': 'Outstanding Payments',
  '/expenses': 'Expenses',
  '/income': 'Other Income',
  '/client-balance': 'Client Balance',
  '/statement': 'Client Statement',
  '/documents': 'Job Cards / Documents',
  '/calendar': 'Calendar',
  '/reports': 'Reports',
  '/profit': 'Monthly Profit',
  '/year': 'Year in Review',
  '/glance': 'At a Glance',
  '/rankings': 'Site Ranking',
  '/today': 'End of Day',
  '/historical': 'Historical Records',
  '/trash': 'Trash',
  '/audit': 'Audit Log',
  '/health': 'Data Health',
  '/settings': 'Settings',
  '/casuals': 'Casual Workers',
  '/ask': 'Ask My Data',
  '/month-end': 'Month-End Pack',
};

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const mode = useAppMode();

  // opening a casual page (e.g. from the At a Glance card) puts the app in Casual mode
  useEffect(() => {
    if (pathname.startsWith('/casuals') && getModeNow() !== 'casual') setMode('casual');
  }, [pathname]);
  // in Casual mode the home page is the casuals list
  useEffect(() => {
    if (mode === 'casual' && pathname === '/') navigate('/casuals', { replace: true });
  }, [mode, pathname]);

  const title =
    titles[pathname] ||
    (pathname.startsWith('/jobs/') ? 'Job Detail' : pathname.startsWith('/casuals/') ? 'Casual Detail' : 'Work Tracker');

  return (
    <div className="flex h-screen bg-slate-50">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <BottomBar onMore={() => setSidebarOpen(true)} onForce={() => setRefresh((k) => k + 1)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar title={title} onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 pb-24 lg:p-6">
          <Outlet key={refresh} />
        </main>
      </div>
    </div>
  );
}