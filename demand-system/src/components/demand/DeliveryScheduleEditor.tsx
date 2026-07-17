import { Plus, Trash2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MARKETING_GOALS } from '@/constants/demand';
import type { TimeSlot } from '@/types';

interface DeliveryScheduleEditorProps {
  deliveryMode: 'full_cycle' | 'phased';
  timeSlots: TimeSlot[];
  years: number[];
  availableMaterialNames: string[];
  onSetDeliveryMode: (mode: 'full_cycle' | 'phased') => void;
  onAdd: () => void;
  onUpdate: (idx: number, field: keyof TimeSlot, val: number | string) => void;
  onToggleMaterial: (idx: number, name: string) => void;
  onRemove: (idx: number) => void;
}

export function isTooClose(ts: { startYear: number; startMonth: number; startDay: number }): boolean {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const start = new Date(ts.startYear, ts.startMonth - 1, ts.startDay);
  start.setHours(0, 0, 0, 0);
  const diff = Math.ceil((start.getTime() - now.getTime()) / (86400000));
  return diff <= 10;
}

export default function DeliveryScheduleEditor({
  deliveryMode,
  timeSlots,
  years,
  availableMaterialNames,
  onSetDeliveryMode,
  onAdd,
  onUpdate,
  onToggleMaterial,
  onRemove,
}: DeliveryScheduleEditorProps) {
  return (
    <div>
      {/* 模式选择 — Duo toggle style */}
      <div className="flex gap-2 mb-3">
        <button type="button" onClick={() => onSetDeliveryMode('full_cycle')}
          className={cn('vl-toggle text-xs',
            deliveryMode === 'full_cycle' ? 'vl-toggle-active' : '')}>
          全周期混投
        </button>
        <button type="button" onClick={() => onSetDeliveryMode('phased')}
          className={cn('vl-toggle text-xs',
            deliveryMode === 'phased' ? 'vl-toggle-active' : '')}>
          分阶段投放不同版本
        </button>
      </div>

      {/* 全周期混投：1个投放周期 */}
      {deliveryMode === 'full_cycle' && (
        <div className="space-y-2">
          {timeSlots.length === 0 && (
            <div className="text-xs text-fog py-2 font-semibold" >点击"全周期混投"后自动生成投放周期</div>
          )}
          {timeSlots.slice(0, 1).map((slot, idx) => {
            const tooClose = isTooClose(slot);
            return (
              <div key={idx} className={cn('mb-2 p-4 rounded-[8px] border bg-parchment text-warm-black space-y-2',
                tooClose ? 'border-status-danger bg-status-danger-bg/30' : 'border-pale-gray')}>
                {tooClose && (
                  <div className="flex items-center gap-1.5 text-xs text-[#cc2020] font-bold bg-status-danger-bg border-2 border-status-danger-border rounded-[16px] px-3 py-2">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    时间太近无法上刊，请延后选择
                  </div>
                )}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <select value={slot.startYear} onChange={(e) => onUpdate(idx, 'startYear', Number(e.target.value))} className="vl-select text-xs min-w-[72px]" style={{padding:'4px 8px'}}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <select value={slot.startMonth} onChange={(e) => onUpdate(idx, 'startMonth', Number(e.target.value))} className="vl-select text-xs min-w-[60px]" style={{padding:'4px 8px'}}>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{m}月</option>)}
                  </select>
                  <select value={slot.startDay} onChange={(e) => onUpdate(idx, 'startDay', Number(e.target.value))} className="vl-select text-xs min-w-[52px]" style={{padding:'4px 8px'}}>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}日</option>)}
                  </select>
                  <span className="text-fog text-xs font-bold">—</span>
                  <select value={slot.endYear} onChange={(e) => onUpdate(idx, 'endYear', Number(e.target.value))} className="vl-select text-xs min-w-[72px]" style={{padding:'4px 8px'}}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <select value={slot.endMonth} onChange={(e) => onUpdate(idx, 'endMonth', Number(e.target.value))} className="vl-select text-xs min-w-[60px]" style={{padding:'4px 8px'}}>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{m}月</option>)}
                  </select>
                  <select value={slot.endDay} onChange={(e) => onUpdate(idx, 'endDay', Number(e.target.value))} className="vl-select text-xs min-w-[52px]" style={{padding:'4px 8px'}}>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}日</option>)}
                  </select>
                  <select value={slot.marketingGoal} onChange={(e) => onUpdate(idx, 'marketingGoal', e.target.value)} className="vl-select text-xs flex-1 min-w-[120px]" style={{padding:'4px 8px'}}>
                    {MARKETING_GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 分阶段投放不同版本 */}
      {deliveryMode === 'phased' && (
        <div className="space-y-2">
          <div className="flex justify-end">
            <button onClick={onAdd} className="vl-btn vl-btn-outline text-xs py-2 px-4"><Plus className="w-3 h-3" />添加投放周期</button>
          </div>
          {timeSlots.map((slot, idx) => {
            const tooClose = isTooClose(slot);
            return (
              <div key={idx} className={cn('mb-2 p-4 rounded-[8px] border bg-parchment text-warm-black space-y-2',
                tooClose ? 'border-status-danger bg-status-danger-bg/30' : 'border-pale-gray')}>
                {tooClose && (
                  <div className="flex items-center gap-1.5 text-xs text-[#cc2020] font-bold bg-status-danger-bg border-2 border-status-danger-border rounded-[16px] px-3 py-2">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    时间太近无法上刊，请延后选择
                  </div>
                )}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <select value={slot.startYear} onChange={(e) => onUpdate(idx, 'startYear', Number(e.target.value))} className="vl-select text-xs min-w-[72px]" style={{padding:'4px 8px'}}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <select value={slot.startMonth} onChange={(e) => onUpdate(idx, 'startMonth', Number(e.target.value))} className="vl-select text-xs min-w-[60px]" style={{padding:'4px 8px'}}>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{m}月</option>)}
                  </select>
                  <select value={slot.startDay} onChange={(e) => onUpdate(idx, 'startDay', Number(e.target.value))} className="vl-select text-xs min-w-[52px]" style={{padding:'4px 8px'}}>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}日</option>)}
                  </select>
                  <span className="text-fog text-xs font-bold">—</span>
                  <select value={slot.endYear} onChange={(e) => onUpdate(idx, 'endYear', Number(e.target.value))} className="vl-select text-xs min-w-[72px]" style={{padding:'4px 8px'}}>
                    {years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <select value={slot.endMonth} onChange={(e) => onUpdate(idx, 'endMonth', Number(e.target.value))} className="vl-select text-xs min-w-[60px]" style={{padding:'4px 8px'}}>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{m}月</option>)}
                  </select>
                  <select value={slot.endDay} onChange={(e) => onUpdate(idx, 'endDay', Number(e.target.value))} className="vl-select text-xs min-w-[52px]" style={{padding:'4px 8px'}}>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}日</option>)}
                  </select>
                  <select value={slot.marketingGoal} onChange={(e) => onUpdate(idx, 'marketingGoal', e.target.value)} className="vl-select text-xs flex-1 min-w-[120px]" style={{padding:'4px 8px'}}>
                    {MARKETING_GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                  <button onClick={() => onRemove(idx)} className="text-fog hover:text-status-danger p-1 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
                {/* 投放素材（版本命名选择） — pill tags */}
                <div>
                  <label className="block text-xs text-gravel mb-1 font-bold" >投放素材</label>
                  <div className="flex flex-wrap gap-1.5">
                    {availableMaterialNames.map((name) => (
                      <button key={name} type="button" onClick={() => onToggleMaterial(idx, name)}
                        className={cn('vl-tag text-xs',
                          (slot.materialNames || []).includes(name)
                            ? 'vl-tag-selected' : '')}>
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
          {timeSlots.length === 0 && (
            <div className="text-xs text-fog py-2 font-semibold" >点击"添加投放周期"创建分阶段投放安排</div>
          )}
        </div>
      )}
    </div>
  );
}
