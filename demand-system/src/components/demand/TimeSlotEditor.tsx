import { Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MARKETING_GOALS } from '@/constants/demand';
import type { TimeSlot } from '@/types';

interface TimeSlotEditorProps {
  timeSlots: TimeSlot[];
  years: number[];
  availableMaterialNames: string[];
  onAdd: () => void;
  onUpdate: (idx: number, field: keyof TimeSlot, val: number | string) => void;
  onToggleMaterial: (idx: number, name: string) => void;
  onRemove: (idx: number) => void;
}

export default function TimeSlotEditor({
  timeSlots,
  years,
  availableMaterialNames,
  onAdd,
  onUpdate,
  onToggleMaterial,
  onRemove,
}: TimeSlotEditorProps) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm font-medium text-warm-black">全局投放周期</label>
        <button onClick={onAdd} className="text-xs text-stone-slate hover:text-ember-glow font-medium flex items-center gap-1"><Plus className="w-3 h-3" />添加</button>
      </div>
      {timeSlots.map((slot, idx) => (
        <div key={idx} className="mb-2 p-3 rounded-[8px] border border-pale-gray bg-parchment text-warm-black space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <select value={slot.startYear} onChange={(e) => onUpdate(idx, 'startYear', Number(e.target.value))} className="vl-select text-xs min-w-[64px]" style={{padding:'4px 8px'}}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select value={slot.startMonth} onChange={(e) => onUpdate(idx, 'startMonth', Number(e.target.value))} className="vl-select text-xs min-w-[52px]" style={{padding:'4px 8px'}}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{m}月</option>)}
            </select>
            <select value={slot.startDay} onChange={(e) => onUpdate(idx, 'startDay', Number(e.target.value))} className="vl-select text-xs min-w-[44px]" style={{padding:'4px 8px'}}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}日</option>)}
            </select>
            <span className="text-stone-slate text-xs">—</span>
            <select value={slot.endYear} onChange={(e) => onUpdate(idx, 'endYear', Number(e.target.value))} className="vl-select text-xs min-w-[64px]" style={{padding:'4px 8px'}}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <select value={slot.endMonth} onChange={(e) => onUpdate(idx, 'endMonth', Number(e.target.value))} className="vl-select text-xs min-w-[52px]" style={{padding:'4px 8px'}}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>{m}月</option>)}
            </select>
            <select value={slot.endDay} onChange={(e) => onUpdate(idx, 'endDay', Number(e.target.value))} className="vl-select text-xs min-w-[44px]" style={{padding:'4px 8px'}}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}日</option>)}
            </select>
            <select value={slot.marketingGoal} onChange={(e) => onUpdate(idx, 'marketingGoal', e.target.value)} className="vl-select text-xs flex-1 min-w-[100px]" style={{padding:'4px 8px'}}>
              {MARKETING_GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <button onClick={() => onRemove(idx)} className="text-stone-slate hover:text-status-danger p-1"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
          {/* 投放素材 */}
          <div>
            <label className="block text-xs text-stone-slate mb-1">投放素材</label>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => onToggleMaterial(idx, '多版混投')}
                className={cn('vl-tag text-xs',
                  (slot.materialNames || []).includes('多版混投')
                    ? 'vl-tag-selected' : '')}>
                多版混投
              </button>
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
      ))}
    </div>
  );
}
