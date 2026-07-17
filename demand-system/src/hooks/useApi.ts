import { useState, useEffect, useCallback } from 'react';
import type { DemandRecord, TaskAssignment } from '@/types';

const API_URL = import.meta.env.VITE_API_URL || '';

function getAdminToken(): string | null {
  return sessionStorage.getItem('admin_token');
}

export async function fetchJson<T>(url: string, opts?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const apiKey = import.meta.env.VITE_API_KEY;
  if (apiKey) {
    headers['X-API-Key'] = apiKey;
  }
  // Attach admin token for authenticated requests (PATCH/DELETE)
  const adminToken = getAdminToken();
  if (adminToken) {
    headers['X-Admin-Token'] = adminToken;
  }
  const res = await fetch(`${API_URL}${url}`, {
    headers,
    ...opts,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

export function useDemands() {
  const [demands, setDemands] = useState<DemandRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (params?: { status?: string; filler?: string }) => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (params?.status) qs.set('status', params.status);
      if (params?.filler) qs.set('filler', params.filler);
      const query = qs.toString() ? `?${qs.toString()}` : '';
      const data = await fetchJson<{ items: DemandRecord[]; totalItems: number }>(`/api/demands${query}`);
      setDemands(data.items || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '加载失败';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = useCallback(async (demand: Omit<DemandRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
    const res = await fetchJson<DemandRecord>('/api/demands', {
      method: 'POST',
      body: JSON.stringify(demand),
    });
    setDemands((prev) => [res, ...prev]);
    return res;
  }, []);

  const update = useCallback(async (id: string, patch: Partial<DemandRecord>) => {
    const res = await fetchJson<DemandRecord>(`/api/demands/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setDemands((prev) => prev.map((d) => (d.id === id ? res : d)));
    return res;
  }, []);

  const remove = useCallback(async (id: string) => {
    await fetchJson(`/api/demands/${id}`, { method: 'DELETE' });
    setDemands((prev) => prev.filter((d) => d.id !== id));
  }, []);

  return { demands, loading, error, refresh, create, update, remove };
}

export function useTasks() {
  const [tasks, setTasks] = useState<TaskAssignment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchJson<{ items: TaskAssignment[]; totalItems: number }>('/api/tasks');
      setTasks(data.items || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '加载失败';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = useCallback(async (task: Omit<TaskAssignment, 'id' | 'createdAt' | 'updatedAt'>) => {
    const res = await fetchJson<TaskAssignment>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(task),
    });
    setTasks((prev) => [res, ...prev]);
    return res;
  }, []);

  const update = useCallback(async (id: string, patch: Partial<TaskAssignment>) => {
    const res = await fetchJson<TaskAssignment>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setTasks((prev) => prev.map((t) => (t.id === id ? res : t)));
    return res;
  }, []);

  const remove = useCallback(async (id: string) => {
    await fetchJson(`/api/tasks/${id}`, { method: 'DELETE' });
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { tasks, loading, error, refresh, create, update, remove };
}
