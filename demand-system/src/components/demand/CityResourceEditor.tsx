import { Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OTHER_RT, CITY_RESOURCE_TYPES, NATIONAL_RESOURCE_TYPES } from '@/types';
import { isGroupActive, toggleCityGroup, TIER1_CITIES, NEW_TIER1_CITIES, OTHER_CITIES } from '@/constants/demand';
import type { CustomCityEntry, CityPriority, ResourceType, BusinessUnit } from '@/types';

const CAN_SELECT_ALL_UNITS: BusinessUnit[] = ['天猫品牌', '淘宝品牌', '全明星-娱乐营销'];

interface CityResourceEditorProps {
  customCities: CustomCityEntry[];
  businessUnit: BusinessUnit;
  onToggleRT: (idx: number, rt: ResourceType) => void;
  onSetOtherDesc: (idx: number, desc: string) => void;
  onRemove: (idx: number) => void;
  onSetPriority: (idx: number, priority: CityPriority) => void;
  onReplaceCities: (cities: CustomCityEntry[]) => void;
  onSelectAllRT: (idx: number) => void;
}

export default function CityResourceEditor({
  customCities,
  businessUnit,
  onToggleRT,
  onSetOtherDesc,
  onRemove,
  onSetPriority,
  onReplaceCities,
  onSelectAllRT,
}: CityResourceEditorProps) {
  const canSelectAll = CAN_SELECT_ALL_UNITS.includes(businessUnit);

  const nationalActive = customCities.some((c) => c.isNational);
  const tier1Active = isGroupActive(customCities, TIER1_CITIES);
  const newTier1Active = isGroupActive(customCities, NEW_TIER1_CITIES);
  const otherActive = isGroupActive(customCities, OTHER_CITIES);

  const handleToggleNational = () => {
    if (nationalActive) {
      onReplaceCities(customCities.filter((c) => !c.isNational));
    } else {
      onReplaceCities([...customCities, { province: '全国', city: '全国', priority: '' as CityPriority, resourceTypes: [] as ResourceType[], isNational: true }]);
    }
  };

  const handleToggleGroup = (group: { province: string; city: string }[]) => {
    const next = toggleCityGroup(customCities, group);
    onReplaceCities(next);
  };

  return (
    <div>
      {/* 分组按钮 — toggle 模式 */}
      <div className="flex items-center gap-1.5 flex-wrap mb-3">
        <button onClick={handleToggleNational}
          className={cn('text-xs py-2 px-3 rounded-full border transition-all font-medium',
            nationalActive
              ? 'bg-obsidian text-eggshell border-obsidian'
              : 'bg-parchment text-ember-glow border-pale-gray hover:border-ember-glow'
          )}>
          {nationalActive ? '✓' : '+'} 全国
        </button>
        <button onClick={() => handleToggleGroup(TIER1_CITIES)}
          className={cn('text-xs py-2 px-3 rounded-full border transition-all font-medium',
            tier1Active
              ? 'bg-obsidian text-eggshell border-obsidian'
              : 'bg-parchment text-ember-glow border-pale-gray hover:border-ember-glow'
          )}>
          {tier1Active ? '✓' : '+'} 一线5城
        </button>
        <button onClick={() => handleToggleGroup(NEW_TIER1_CITIES)}
          className={cn('text-xs py-2 px-3 rounded-full border transition-all font-medium',
            newTier1Active
              ? 'bg-obsidian text-eggshell border-obsidian'
              : 'bg-parchment text-ember-glow border-pale-gray hover:border-ember-glow'
          )}>
          {newTier1Active ? '✓' : '+'} 新一线12城
        </button>
        <button onClick={() => handleToggleGroup(OTHER_CITIES)}
          className={cn('text-xs py-2 px-3 rounded-full border transition-all font-medium',
            otherActive
              ? 'bg-obsidian text-eggshell border-obsidian'
              : 'bg-parchment text-ember-glow border-pale-gray hover:border-ember-glow'
          )}>
          {otherActive ? '✓' : '+'} 其他城市
        </button>
      </div>

      {/* 城市卡片列表 — 仅在有点击后出现 */}
      {customCities.length > 0 && customCities.map((city, idx) => {
        const isNational = city.isNational;
        const resourceTypeList = isNational ? NATIONAL_RESOURCE_TYPES : CITY_RESOURCE_TYPES;
        const hasPriority = isNational || !!city.priority;
        const disabled = !hasPriority;
        const selectableTypes = isNational ? NATIONAL_RESOURCE_TYPES : CITY_RESOURCE_TYPES.filter((rt) => rt !== OTHER_RT);
        const allSelected = selectableTypes.every((rt) => city.resourceTypes.includes(rt));

        return (
        <div key={idx} className="mb-3 p-4 rounded-[8px] border border-pale-gray bg-parchment text-warm-black">
          <div className="flex items-center gap-2 mb-2">
            <span className={cn('vl-tag text-[11px]', isNational ? 'bg-powder text-signal-blue border-signal-blue' : 'bg-powder text-cinder')}>{city.province || '未分类'}</span>
            <span className="text-sm font-bold text-warm-black flex-1" >{city.city}</span>
            {!isNational && (
              <div className="flex items-center gap-1">
                <span className="text-[10px] text-gravel font-bold">等级</span>
                {(['P0', 'P1'] as CityPriority[]).map((p) => (
                  <button key={p} type="button" onClick={() => onSetPriority(idx, city.priority === p ? '' : p)}
                    className={cn('vl-toggle text-[11px] py-1 px-2.5',
                      city.priority === p
                        ? (p === 'P0' ? 'bg-status-danger text-white border-status-danger' : 'bg-ember-glow text-white-canvas border-ember-glow')
                        : '')}>
                    {p}
                  </button>
                ))}
              </div>
            )}
            <button onClick={() => onRemove(idx)} className="text-fog hover:text-status-danger p-1 transition-colors"><Trash2 className="w-4 h-4" /></button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {resourceTypeList.map((rt) => {
              const selected = city.resourceTypes.includes(rt);
              return (
                <button key={rt} type="button"
                  disabled={disabled}
                  onClick={() => !disabled && onToggleRT(idx, rt)}
                  className={cn(
                    'vl-tag text-xs',
                    disabled
                      ? 'bg-powder text-stone-slate border-pale-gray cursor-not-allowed opacity-50'
                      : selected
                        ? 'vl-tag-selected'
                        : ''
                  )}>
                  {rt}
                </button>
              );
            })}
            {canSelectAll && (
              <button type="button" onClick={() => onSelectAllRT(idx)} disabled={disabled}
                className={cn(
                  'vl-tag text-xs font-bold',
                  disabled
                    ? 'bg-powder text-stone-slate border-pale-gray cursor-not-allowed opacity-50'
                    : allSelected
                      ? 'bg-status-danger text-white border-status-danger'
                      : 'bg-powder text-status-danger border-pale-gray hover:border-status-danger'
                )}>
                全选（请慎重选择）
              </button>
            )}
          </div>
          {!isNational && city.resourceTypes.includes(OTHER_RT) && (
            <input value={city.otherResourceDescription || ''} onChange={(e) => onSetOtherDesc(idx, e.target.value)}
              placeholder="请指定定向媒体/区域" className="vl-input mt-2 w-full text-sm py-2" />
          )}
          {!hasPriority && !isNational && (
            <div className="mt-1.5 text-[11px] text-status-danger font-bold" >请先选择城市等级（P0/P1），再选择资源类型</div>
          )}
        </div>
        );
      })}
    </div>
  );
}
