import { useState, useMemo } from 'react';
import { Plus, Trash2, RefreshCw, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTasks, useDemands } from '@/hooks/useApi';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import type { TaskAssignment } from '@/types';

const ASSIGNEES = ['小红', '小蓝', '小白', '设计组', '文案组', '运营组'];
const PRIORITY_COLORS = {
  high: { label: '高', color: 'bg-status-danger-bg text-status-danger border-status-danger-border' },
  medium: { label: '中', color: 'bg-status-warn-bg text-status-warn border-status-warn-border' },
  low: { label: '低', color: 'bg-powder text-stone-slate border-pale-gray' },
};

export default function TaskBoard() {
  const { tasks, loading, error, refresh, create, update, remove } = useTasks();
  const { demands } = useDemands();
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [newTask, setNewTask] = useState({ title: '', assignee: '小红', priority: 'medium' as TaskAssignment['priority'], dueDate: '', description: '', demandId: '' });

  const columns: { key: TaskAssignment['status']; label: string; color: string; accent: string }[] = [
    { key: 'todo', label: '待处理', color: 'bg-powder', accent: 'border-pale-gray' },
    { key: 'doing', label: '进行中', color: 'bg-powder/50', accent: 'border-pale-gray' },
    { key: 'done', label: '已完成', color: 'bg-status-success-bg/30', accent: 'border-status-success-border' },
  ];

  const grouped = useMemo(() => {
    const map: Record<string, TaskAssignment[]> = { todo: [], doing: [], done: [] };
    for (const t of tasks) {
      map[t.status] = [...(map[t.status] || []), t];
    }
    return map;
  }, [tasks]);

  const handleAdd = async () => {
    if (!newTask.title.trim()) return;
    await create({ ...newTask, status: 'todo' });
    setShowAdd(false);
    setNewTask({ title: '', assignee: '小红', priority: 'medium', dueDate: '', description: '', demandId: '' });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="vl-heading text-[32px]">任务看板</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowAdd(true)} className="vl-btn vl-btn-primary text-sm">
            <Plus className="w-4 h-4" />新建任务
          </button>
          <button onClick={refresh} disabled={loading} className="vl-btn vl-btn-ghost text-sm">
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />刷新
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-status-danger font-medium bg-status-danger-bg border border-status-danger-border rounded-[16px] px-4 py-2.5">
          <AlertTriangle className="w-4 h-4" />{error}
        </div>
      )}

      {showAdd && (
        <div className="vl-card p-5 space-y-3">
          <h3 className="vl-heading text-lg">新建任务</h3>
          <div className="grid grid-cols-2 gap-3">
            <input value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              placeholder="任务标题" className="vl-input text-sm" />
            <select value={newTask.assignee} onChange={(e) => setNewTask({ ...newTask, assignee: e.target.value })} className="vl-select text-sm">
              {ASSIGNEES.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select value={newTask.priority} onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as TaskAssignment['priority'] })} className="vl-select text-sm">
              <option value="high">高优先级</option>
              <option value="medium">中优先级</option>
              <option value="low">低优先级</option>
            </select>
            <input type="date" value={newTask.dueDate} onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })} className="vl-select text-sm" />
            <select value={newTask.demandId} onChange={(e) => setNewTask({ ...newTask, demandId: e.target.value })} className="vl-select text-sm col-span-2">
              <option value="">关联需求（可选）</option>
              {demands.map((d) => <option key={d.id} value={d.id}>{d.projectName} - {d.businessUnit}</option>)}
            </select>
            <textarea value={newTask.description} onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              placeholder="任务描述" className="vl-input text-sm col-span-2 h-20 resize-none" />
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowAdd(false)} className="vl-btn vl-btn-ghost text-sm">取消</button>
            <button onClick={handleAdd} className="vl-btn vl-btn-primary text-sm">创建</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        {columns.map((col) => (
          <div key={col.key} className={cn('rounded-[16px] border p-3', col.color, col.accent)}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="vl-label text-warm-black">{col.label}</h3>
              <span className="vl-tag text-xs bg-parchment text-stone-slate">{grouped[col.key]?.length || 0}</span>
            </div>
            <div className="space-y-2">
              {grouped[col.key]?.map((task) => (
                <div key={task.id} className="bg-parchment rounded-[8px] border border-pale-gray p-3 shadow-card hover:shadow-card-hover transition-shadow text-warm-black">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-warm-black flex-1">{task.title}</p>
                    <button onClick={() => setConfirmDelete(task.id)} className="text-fog hover:text-status-danger shrink-0 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                  {task.description && <p className="text-xs text-gravel mt-1 line-clamp-2">{task.description}</p>}
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    <span className={cn('text-[10px] font-medium px-2 py-0.5 rounded-full border', PRIORITY_COLORS[task.priority].color)}>{PRIORITY_COLORS[task.priority].label}</span>
                    <span className="text-[10px] text-gravel font-medium">{task.assignee}</span>
                    {task.dueDate && <span className="text-[10px] text-fog">{task.dueDate}</span>}
                  </div>
                  <div className="flex gap-1 mt-2">
                    {col.key !== 'todo' && <button onClick={() => update(task.id, { status: 'todo' })} className="vl-btn vl-btn-ghost text-[10px] py-1 px-2">待处理</button>}
                    {col.key !== 'doing' && <button onClick={() => update(task.id, { status: 'doing' })} className="vl-btn vl-btn-outline text-[10px] py-1 px-2">进行中</button>}
                    {col.key !== 'done' && <button onClick={() => update(task.id, { status: 'done' })} className="vl-btn vl-btn-primary text-[10px] py-1 px-2">已完成</button>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={confirmDelete !== null}
        title="删除任务"
        message="确定删除此任务？此操作不可撤销。"
        confirmLabel="删除"
        danger
        onConfirm={() => { if (confirmDelete) remove(confirmDelete); setConfirmDelete(null); }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
