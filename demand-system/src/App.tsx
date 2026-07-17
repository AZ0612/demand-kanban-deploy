import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LayoutDashboard, KanbanSquare, PencilLine, LogIn, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fetchJson } from '@/hooks/useApi';
import DemandCollection from '@/components/pages/DemandCollection';
import DemandSummary from '@/components/pages/DemandSummary';
import TaskBoard from '@/components/pages/TaskBoard';

type DashboardPage = 'collection' | 'summary' | 'tasks';

// 全知视角：填写 + 汇总 + 任务看板
function DashboardLayout() {
  const [page, setPage] = useState<DashboardPage>('collection');
  const [isAdmin, setIsAdmin] = useState(() => !!sessionStorage.getItem('admin_token'));
  const [showLogin, setShowLogin] = useState(false);
  const [loginPwd, setLoginPwd] = useState('');
  const [loginErr, setLoginErr] = useState('');

  const handleLogin = async () => {
    if (!loginPwd.trim()) return;
    try {
      const { token } = await fetchJson<{ token: string }>('/api/auth/admin', {
        method: 'POST',
        body: JSON.stringify({ password: loginPwd.trim() }),
      });
      sessionStorage.setItem('admin_token', token);
      setIsAdmin(true);
      setShowLogin(false);
      setLoginPwd('');
      setLoginErr('');
    } catch (err) {
      setLoginErr(err instanceof Error ? err.message : '密码错误');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('admin_token');
    setIsAdmin(false);
  };

  const navItems: { key: DashboardPage; label: string; icon: React.ReactNode }[] = [
    { key: 'collection', label: '需求填写', icon: <PencilLine className="w-4 h-4" /> },
    { key: 'summary', label: '需求汇总', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'tasks', label: '任务看板', icon: <KanbanSquare className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-eggshell">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-eggshell border-b border-chalk">
        <div className="max-w-[1200px] mx-auto px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-obsidian flex items-center justify-center">
                <span className="text-[10px] font-bold text-eggshell leading-none">DS</span>
              </div>
              <h1 className="vl-heading text-[24px]">需求管理看板</h1>
            </div>
            <div className="flex items-center gap-2">
              {isAdmin ? (
                <button onClick={handleLogout} className="vl-btn vl-btn-ghost text-xs py-1.5 px-3 gap-1.5">
                  <LogOut className="w-3.5 h-3.5" /> 登出
                </button>
              ) : (
                <button onClick={() => setShowLogin(true)} className="vl-btn vl-btn-primary text-xs py-1.5 px-3 gap-1.5">
                  <LogIn className="w-3.5 h-3.5" /> 管理员登录
                </button>
              )}
            </div>
          </div>
        </div>
        {/* Login bar */}
        {showLogin && !isAdmin && (
          <div className="bg-powder border-b border-chalk">
            <div className="max-w-[1200px] mx-auto px-8 py-2 flex items-center gap-3">
              <input
                type="password"
                value={loginPwd}
                onChange={(e) => setLoginPwd(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                placeholder="管理员密码"
                className="vl-input text-xs py-1.5 px-3 w-48"
                autoFocus
              />
              <button onClick={handleLogin} className="vl-btn vl-btn-primary text-xs py-1.5 px-4">确认</button>
              <button onClick={() => { setShowLogin(false); setLoginErr(''); }} className="vl-btn vl-btn-ghost text-xs py-1.5 px-3">取消</button>
              {loginErr && <span className="text-xs text-status-danger font-medium">{loginErr}</span>}
            </div>
          </div>
        )}
      </header>

      {/* Nav — pill tabs */}
      <nav className="bg-eggshell border-b border-chalk">
        <div className="max-w-[1200px] mx-auto px-8 py-3">
          <div className="flex gap-2">
            {navItems.map((item) => (
              <button
                key={item.key}
                onClick={() => setPage(item.key)}
                className={cn(
                  'vl-nav-pill',
                  page === item.key && 'vl-nav-pill-active'
                )}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-8 py-8">
        {page === 'collection' && <DemandCollection />}
        {page === 'summary' && <DemandSummary />}
        {page === 'tasks' && <TaskBoard />}
      </main>
    </div>
  );
}

// 需求方入口：简化填写页面，附带汇总/管理入口
function FillPage() {
  const [showLogin, setShowLogin] = useState(false);
  const [loginPwd, setLoginPwd] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [isAdmin, setIsAdmin] = useState(() => !!sessionStorage.getItem('admin_token'));

  const handleLogin = async () => {
    if (!loginPwd.trim()) return;
    try {
      const { token } = await fetchJson<{ token: string }>('/api/auth/admin', {
        method: 'POST',
        body: JSON.stringify({ password: loginPwd.trim() }),
      });
      sessionStorage.setItem('admin_token', token);
      setIsAdmin(true);
      setShowLogin(false);
      setLoginPwd('');
      setLoginErr('');
    } catch (err) {
      setLoginErr(err instanceof Error ? err.message : '密码错误');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('admin_token');
    setIsAdmin(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-eggshell">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-eggshell border-b border-chalk">
        <div className="max-w-[1200px] mx-auto px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-obsidian flex items-center justify-center">
                <span className="text-[10px] font-bold text-eggshell leading-none">DS</span>
              </div>
              <h1 className="vl-heading text-[24px]">需求收集系统</h1>
            </div>
            <div className="flex items-center gap-2">
              <a href="/dashboard" className="vl-btn vl-btn-outline text-xs py-1.5 px-3 gap-1.5">
                <LayoutDashboard className="w-3.5 h-3.5" /> 需求汇总
              </a>
              {isAdmin ? (
                <button onClick={handleLogout} className="vl-btn vl-btn-ghost text-xs py-1.5 px-3 gap-1.5">
                  <LogOut className="w-3.5 h-3.5" /> 登出
                </button>
              ) : (
                <button onClick={() => setShowLogin(true)} className="vl-btn vl-btn-ghost text-xs py-1.5 px-3 gap-1.5">
                  <LogIn className="w-3.5 h-3.5" /> 管理员
                </button>
              )}
            </div>
          </div>
        </div>
        {/* Login bar */}
        {showLogin && !isAdmin && (
          <div className="bg-powder border-b border-chalk">
            <div className="max-w-[1200px] mx-auto px-8 py-2 flex items-center gap-3">
              <input
                type="password"
                value={loginPwd}
                onChange={(e) => setLoginPwd(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                placeholder="管理员密码"
                className="vl-input text-xs py-1.5 px-3 w-48"
                autoFocus
              />
              <button onClick={handleLogin} className="vl-btn vl-btn-primary text-xs py-1.5 px-4">确认</button>
              <button onClick={() => { setShowLogin(false); setLoginErr(''); }} className="vl-btn vl-btn-ghost text-xs py-1.5 px-3">取消</button>
              {loginErr && <span className="text-xs text-status-danger font-medium">{loginErr}</span>}
            </div>
          </div>
        )}
      </header>

      {/* Main */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-8 py-8">
        <DemandCollection />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardLayout />} />
        <Route path="/fill" element={<FillPage />} />
        <Route path="/dashboard" element={<DashboardLayout />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
