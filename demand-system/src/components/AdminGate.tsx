import { useState } from 'react';
import { Lock, LogIn, AlertCircle } from 'lucide-react';
import { fetchJson } from '@/hooks/useApi';

export default function AdminGate({ onAuth }: { onAuth: (token: string) => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setLoading(true);
    setError('');
    try {
      const { token } = await fetchJson<{ token: string }>('/api/auth/admin', {
        method: 'POST',
        body: JSON.stringify({ password: password.trim() }),
      });
      sessionStorage.setItem('admin_token', token);
      onAuth(token);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '验证失败';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-deep-forest flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="bg-parchment rounded-[12px] shadow-modal border border-pale-gray p-8 text-warm-black">
          <div className="flex flex-col items-center mb-6">
            <div className="w-14 h-14 rounded-[12px] bg-ember-glow flex items-center justify-center mb-4 shadow-md">
              <Lock className="w-7 h-7 text-white-canvas" />
            </div>
            <h2 className="text-lg font-semibold text-warm-black">管理员验证</h2>
            <p className="text-sm text-stone-slate mt-1">请输入管理员密码以继续</p>
          </div>

          {error && (
            <div className="mb-4 flex items-center gap-2 text-sm text-status-danger bg-status-danger-bg border border-status-danger-border rounded-[8px] px-3 py-2">
              <AlertCircle className="w-4 h-4 shrink-0" />{error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="管理员密码"
                autoFocus
                className="vl-input w-full text-center tracking-widest"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !password.trim()}
              className="vl-btn vl-btn-primary w-full disabled:opacity-50"
            >
              <LogIn className="w-4 h-4" />
              {loading ? '验证中...' : '进入管理后台'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
