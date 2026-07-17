import { useState, useMemo, Fragment } from 'react';
import { RefreshCw, UserCheck, MessageSquare, AlertTriangle, ChevronDown, ChevronRight, Trash2, Pencil, X, Download, AlertCircle, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDemands } from '@/hooks/useApi';
import { OTHER_RT, CITY_RESOURCE_TYPES, NATIONAL_RESOURCE_TYPES } from '@/types';
import { BUSINESS_UNITS } from '@/constants/demand';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import type { DemandRecord, BusinessUnit, ResourceType, CustomCityEntry, BrandAppearance } from '@/types';
import * as XLSX from 'xlsx';

/** 获取需求最早的投放起始日期 */
function getEarliestStartDate(d: DemandRecord): Date | null {
  const dates: Date[] = [];
  for (const ts of (d.timeSlots || [])) {
    dates.push(new Date(ts.startYear, ts.startMonth - 1, ts.startDay));
  }
  for (const mf of (d.materialForms || [])) {
    for (const v of (mf.versions || [])) {
      for (const ts of (v.timeSlots || [])) {
        dates.push(new Date(ts.startYear, ts.startMonth - 1, ts.startDay));
      }
    }
  }
  if (dates.length === 0) return null;
  return dates.reduce((earliest, d) => d < earliest ? d : earliest, dates[0]);
}

/** 投放起始日期距今是否≤11天 */
function isUrgent(d: DemandRecord): boolean {
  const start = getEarliestStartDate(d);
  if (!start) return false;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  start.setHours(0, 0, 0, 0);
  const diff = Math.ceil((start.getTime() - now.getTime()) / 86400000);
  return diff <= 11;
}

const CAN_SELECT_ALL_UNITS = ['淘宝品牌', '天猫品牌', '全明星-娱乐营销'];
const DEMAND_STATUSES = [
  { value: 'draft', label: '草稿' },
  { value: 'submitted', label: '已提交' },
  { value: 'modification_requested', label: '修改申请中' },
  { value: 'resource_confirmed', label: '资源确认中' },
] as const;

const PM_OPTIONS = ['小红', '小蓝', '小白'];
const BRAND_APPEARANCE_LABEL: Record<BrandAppearance, string> = {
  '是': '是（请联系PM提交双A计划审核）',
  '否-多商家集合': '否，会出现多商家集合',
  '否-不会出现商家logo': '否，不会出现商家logo',
};
const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  draft: { label: '草稿', color: 'text-stone-slate', bg: 'bg-powder border-pale-gray' },
  submitted: { label: '已提交', color: 'text-ember-glow', bg: 'bg-powder border-pale-gray' },
  modification_requested: { label: '修改申请中', color: 'text-status-warn', bg: 'bg-status-warn-bg border-status-warn-border' },
  resource_confirmed: { label: '资源确认中，请联系对应PM', color: 'text-status-success', bg: 'bg-status-success-bg border-status-success-border' },
};

const STATUS_LABEL: Record<string, string> = {
  submitted: '已提交',
  modification_requested: '修改申请中',
  resource_confirmed: '资源确认中',
  draft: '草稿',
};

export default function DemandSummary() {
  const { demands, loading, error, refresh, update, remove } = useDemands();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [pmFilter, setPmFilter] = useState<string>('all');
  const [modifyingId, setModifyingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingDemand, setEditingDemand] = useState<DemandRecord | null>(null);
  const [editForm, setEditForm] = useState<Partial<DemandRecord>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const list = demands.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (pmFilter !== 'all') {
        if (pmFilter === 'undefined') return !d.pm;
        return d.pm === pmFilter;
      }
      return true;
    });
    return list.sort((a, b) => {
      const aUrgent = isUrgent(a) ? 0 : 1;
      const bUrgent = isUrgent(b) ? 0 : 1;
      return aUrgent - bUrgent;
    });
  }, [demands, statusFilter, pmFilter]);

  const stats = useMemo(() => {
    const total = demands.length;
    const draft = demands.filter((d) => d.status === 'draft').length;
    const submitted = demands.filter((d) => d.status === 'submitted').length;
    const modReq = demands.filter((d) => d.status === 'modification_requested').length;
    const resConf = demands.filter((d) => d.status === 'resource_confirmed').length;
    return { total, draft, submitted, modReq, resConf };
  }, [demands]);

  const exportExcel = () => {
    const rows = filtered.flatMap((d) => {
      const versionParts: string[] = [];
      for (const mf of (d.materialForms || [])) {
        const label = mf.materialName || mf.form;
        for (const v of (mf.versions || [])) {
          let part = `${label} ${v.versionLabel}: ${v.content || '-'}`;
          if (v.useVI) part += `[大促VI:${v.useVI}]`;
          if (v.brandAppearance) part += `[${BRAND_APPEARANCE_LABEL[v.brandAppearance] || v.brandAppearance}]`;
          versionParts.push(part);
        }
      }
      const benefitParts: string[] = [];
      for (const mf of (d.materialForms || [])) {
        const label = mf.materialName || mf.form;
        for (const v of (mf.versions || [])) {
          if (v.benefits?.length) {
            benefitParts.push(`${label} ${v.versionLabel}: ${v.benefits.map((b) => b.benefit + (b.validPeriod ? `(生效周期:${b.validPeriod})` : '')).join('、')}`);
          }
        }
      }
      const versionTsParts: string[] = [];
      for (const mf of (d.materialForms || [])) {
        const label = mf.materialName || mf.form;
        for (const v of (mf.versions || [])) {
          if (v.timeSlots?.length) {
            versionTsParts.push(`${label} ${v.versionLabel}: ${v.timeSlots.map((ts) => `${ts.startYear}/${ts.startMonth}/${ts.startDay}-${ts.endYear}/${ts.endMonth}/${ts.endDay}(${ts.marketingGoal})`).join('、')}`);
          }
        }
      }
      const globalTsParts = (d.timeSlots || []).map((ts) =>
        `${ts.startYear}/${ts.startMonth}/${ts.startDay}-${ts.endYear}/${ts.endMonth}/${ts.endDay}(${ts.marketingGoal})` +
        ((ts.materialNames && ts.materialNames.length > 0) ? `[投放素材:${ts.materialNames.join(',')}]` : '')
      );

      const baseInfo = {
        业务方: d.businessUnit || '',
        项目名称: d.projectName || '',
        项目背景文档: d.projectLinks?.filter((l) => l.url.trim()).map((l) => `${l.label || '文档'}: ${l.url}`).join('；') || '',
        状态: STATUS_LABEL[d.status] || d.status || '',
        PM: d.pm || '',
        填写人: d.filler || '',
        素材形式: d.materialForms?.map((mf) => mf.form + (mf.versionCount ? ` x${mf.versionCount}` : '') + (mf.materialName ? `(${mf.materialName})` : '')).join('、') || '',
        创意内容: versionParts.join('；') || '',
        利益点: benefitParts.join('；') || '',
        版本投放周期: versionTsParts.join('；') || '',
        全局投放周期: globalTsParts.join('、') || '',
      };
      if (d.customCities && d.customCities.length > 0) {
        return d.customCities.map((c) => ({
          ...baseInfo,
          城市: c.city || '',
          等级: c.priority || '',
          资源类型: c.resourceTypes?.join('、') || '',
          定向媒体说明: c.otherResourceDescription || '',
        }));
      }
      return [{ ...baseInfo, 城市: '', 等级: '', 资源类型: '', 定向媒体说明: '' }];
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '需求汇总');
    const now = new Date();
    const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    XLSX.writeFile(wb, `需求汇总_${dateStr}.xlsx`);
  };

  const assignPM = async (id: string, pm: string) => {
    try {
      await update(id, { pm, status: 'resource_confirmed' });
      await refresh();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '请重新登录后重试';
      alert('分配PM失败：' + msg);
    }
  };

  const requestModification = async (id: string) => {
    const demand = demands.find((d) => d.id === id);
    if (!demand) return;
    await update(id, { status: 'modification_requested', modificationCount: (demand.modificationCount || 0) + 1 });
    await refresh();
  };

  const openEdit = (d: DemandRecord) => {
    setEditingDemand(d);
    setEditForm({
      businessUnit: d.businessUnit,
      projectName: d.projectName,
      status: d.status,
      pm: d.pm,
    });
  };

  const handleEditSubmit = async () => {
    if (!editingDemand) return;
    await update(editingDemand.id, editForm);
    await refresh();
    setEditingDemand(null);
    setEditForm({});
  };

  const toggleCityRT = async (demand: DemandRecord, cityIdx: number, rt: ResourceType) => {
    const cities = [...(demand.customCities || [])];
    const c: CustomCityEntry = { ...cities[cityIdx] };
    if (c.resourceTypes.includes(rt)) {
      c.resourceTypes = c.resourceTypes.filter((r: ResourceType) => r !== rt);
      if (rt === OTHER_RT) c.otherResourceDescription = '';
    } else {
      c.resourceTypes = [...c.resourceTypes, rt];
    }
    cities[cityIdx] = c;
    await update(demand.id, { customCities: cities });
    await refresh();
  };

  const selectAllRTs = async (demand: DemandRecord, cityIdx: number) => {
    const cities = [...(demand.customCities || [])];
    const c: CustomCityEntry = { ...cities[cityIdx] };
    const isNational = c.isNational;
    const selectable = isNational
      ? [...NATIONAL_RESOURCE_TYPES]
      : CITY_RESOURCE_TYPES.filter((rt) => rt !== OTHER_RT);
    const allSelected = selectable.every((rt) => c.resourceTypes.includes(rt));
    if (allSelected) {
      c.resourceTypes = c.resourceTypes.filter((r: ResourceType) => !selectable.includes(r));
    } else {
      const toAdd = selectable.filter((rt) => !c.resourceTypes.includes(rt));
      c.resourceTypes = [...c.resourceTypes, ...toAdd];
    }
    cities[cityIdx] = c;
    await update(demand.id, { customCities: cities });
    await refresh();
  };

  const setCityOtherDesc = async (demand: DemandRecord, cityIdx: number, desc: string) => {
    const cities = [...(demand.customCities || [])];
    cities[cityIdx] = { ...cities[cityIdx], otherResourceDescription: desc };
    await update(demand.id, { customCities: cities });
    await refresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="vl-heading text-[32px]">需求汇总</h2>
        <div className="flex items-center gap-3">
          <button onClick={exportExcel} disabled={filtered.length === 0}
            className="vl-btn vl-btn-outline text-sm disabled:opacity-30 disabled:cursor-not-allowed">
            <Download className="w-4 h-4" />导出Excel
          </button>
          <button onClick={() => refresh()} disabled={loading}
            className="vl-btn vl-btn-ghost text-sm">
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />刷新
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-status-danger font-medium bg-status-danger-bg border border-status-danger-border rounded-[16px] px-4 py-2.5">
          <AlertTriangle className="w-4 h-4" />加载失败：{error}
        </div>
      )}

      {/* Stats cards */}
      <div className="grid grid-cols-5 gap-3">
        {[
          { label: '全部', value: stats.total, active: true },
          { label: '草稿', value: stats.draft },
          { label: '已提交', value: stats.submitted },
          { label: '修改申请中', value: stats.modReq },
          { label: '资源确认中', value: stats.resConf },
        ].map((s) => (
          <div key={s.label} className={cn(
            'rounded-[16px] px-5 py-4 border transition-colors',
            s.active
              ? 'bg-obsidian text-eggshell border-obsidian'
              : 'bg-parchment text-warm-black border-pale-gray shadow-card'
          )}>
            <div className={cn('text-3xl vl-heading', s.active ? 'text-eggshell' : 'text-warm-black')}>{s.value}</div>
            <div className={cn('vl-label mt-1', s.active ? 'text-eggshell/70' : '')}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="vl-select text-sm py-2 px-3">
          <option value="all">全部状态</option>
          <option value="draft">草稿</option>
          <option value="submitted">已提交</option>
          <option value="modification_requested">修改申请中</option>
          <option value="resource_confirmed">资源确认中</option>
        </select>
        <select value={pmFilter} onChange={(e) => setPmFilter(e.target.value)} className="vl-select text-sm py-2 px-3">
          <option value="all">全部PM</option>
          {PM_OPTIONS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
          <option value="undefined">未分配</option>
        </select>
      </div>

      {/* Table */}
      <div className="vl-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-powder">
              <tr>
                <th className="text-left px-4 py-3 vl-label">业务方</th>
                <th className="text-left px-4 py-3 vl-label">项目</th>
                <th className="text-left px-4 py-3 vl-label">项目核心信息</th>
                <th className="text-left px-4 py-3 vl-label">状态</th>
                <th className="text-left px-4 py-3 vl-label">填写人</th>
                <th className="text-left px-4 py-3 vl-label">PM</th>
                <th className="text-left px-4 py-3 vl-label">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chalk">
              {filtered.map((d) => {
                const urgent = isUrgent(d);
                const earliest = getEarliestStartDate(d);
                const materialNames = (d.materialForms || []).map((mf) => mf.materialName || mf.form).filter(Boolean).join('、');
                const cityCount = (d.customCities || []).filter((c) => c.city.trim()).length;
                return (
                <Fragment key={d.id}>
                  <tr
                    className={cn('hover:bg-powder/50 cursor-pointer transition-colors', expandedId === d.id && 'bg-powder/30', urgent && 'bg-status-danger-bg/30')}
                    onClick={() => setExpandedId(expandedId === d.id ? null : d.id)}
                  >
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1">
                        {expandedId === d.id ? <ChevronDown className="w-3.5 h-3.5 text-fog" /> : <ChevronRight className="w-3.5 h-3.5 text-fog" />}
                        <span className="text-warm-black font-medium">{d.businessUnit}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-warm-black">{d.projectName}</td>
                    <td className="px-4 py-3">
                      {urgent && (
                        <div className="flex items-center gap-1 text-xs text-status-danger font-medium mb-0.5">
                          <AlertCircle className="w-3 h-3" />时间紧迫
                        </div>
                      )}
                      <div className={cn('text-[11px] space-y-0.5', urgent ? 'text-status-danger' : 'text-gravel')}>
                        {earliest && <div>上刊时间：{earliest.getFullYear()}/{earliest.getMonth() + 1}/{earliest.getDate()}</div>}
                        {materialNames && <div>素材：{materialNames}</div>}
                        <div>城市：{cityCount}个</div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('vl-tag text-[11px]', STATUS_MAP[d.status]?.bg, STATUS_MAP[d.status]?.color)}>
                        {STATUS_MAP[d.status]?.label || d.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gravel">{d.filler || '-'}</td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      {modifyingId === d.id ? (
                        <select autoFocus value={d.pm || ''} onChange={(e) => { assignPM(d.id, e.target.value); setModifyingId(null); }} onBlur={() => setModifyingId(null)}
                          className="vl-select text-xs py-1 px-2">
                          <option value="">未分配</option>
                          {PM_OPTIONS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
                        </select>
                      ) : (
                        <button onClick={() => setModifyingId(d.id)} className="text-xs text-signal-blue hover:text-signal-blue/80 flex items-center gap-1 font-medium">
                          <UserCheck className="w-3 h-3" />{d.pm || '分配PM'}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-2">
                        <button onClick={() => openEdit(d)} className="text-xs text-signal-blue hover:text-signal-blue/80 flex items-center gap-1 font-medium">
                          <Pencil className="w-3 h-3" />编辑
                        </button>
                        <button onClick={() => requestModification(d.id)} className="text-xs text-signal-blue hover:text-signal-blue/80 flex items-center gap-1 font-medium">
                          <MessageSquare className="w-3 h-3" />要求修改
                        </button>
                        <button onClick={() => setConfirmDelete(d.id)} className="text-xs text-status-danger hover:text-status-danger/80 flex items-center gap-1 font-medium">
                          <Trash2 className="w-3 h-3" />删除
                        </button>
                      </div>
                    </td>
                  </tr>
                  {expandedId === d.id && (
                    <tr>
                      <td colSpan={7} className="bg-powder/20 px-6 py-4">
                        <div className="space-y-5">
                          {/* 项目背景文档 */}
                          {d.projectLinks && d.projectLinks.length > 0 && (
                            <div>
                              <div className="vl-label mb-2">项目背景文档</div>
                              <div className="flex flex-wrap gap-2">
                                {d.projectLinks.filter((l) => l.url.trim()).map((link, i) => (
                                  <a key={i} href={link.url} target="_blank" rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-signal-blue hover:text-signal-blue/80 bg-parchment border border-pale-gray rounded-full px-3 py-1.5 transition-colors hover:border-signal-blue">
                                    <FileText className="w-3 h-3" />
                                    {link.label || '文档链接'}
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                          {/* 素材信息 */}
                          <div>
                            <div className="vl-label mb-2">素材信息</div>
                            {d.materialForms && d.materialForms.length > 0 ? (
                              <div className="space-y-2">
                                {d.materialForms.map((mf, mfi) => {
                                  const versions = mf.versions || [];
                                  return (
                                    <div key={mfi} className="vl-card p-4">
                                      <div className="flex items-center gap-2 mb-2">
                                        <span className="text-sm font-medium text-warm-black">{mf.form}</span>
                                        {mf.versionCount > 1 && <span className="text-xs text-fog">x{mf.versionCount}</span>}
                                        {mf.materialName && <span className="text-xs text-gravel">({mf.materialName})</span>}
                                        {(mf.demoFiles && mf.demoFiles.length > 0) && (
                                          <div className="flex gap-1 ml-2">
                                            {mf.demoFiles.map((f, fi) => (
                                              <div key={fi} className="w-10 h-10 rounded-[12px] border border-pale-gray overflow-hidden">
                                                {f.type === 'video' ? (
                                                  <video src={f.url} className="w-full h-full object-cover" muted />
                                                ) : (
                                                  <img src={f.url} className="w-full h-full object-cover" alt="" />
                                                )}
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                      {versions.length > 0 ? (
                                        <div className="space-y-1.5 pl-3 border-l-2 border-obsidian">
                                          {versions.map((v, vi) => (
                                            <div key={vi} className="text-xs">
                                              <span className="vl-tag bg-powder text-cinder text-[11px] mr-1.5">{v.versionLabel || `v${vi + 1}`}</span>
                                              <span className="text-warm-black font-medium">{v.content || '-'}</span>
                                              {v.useVI && <span className="ml-1 text-gravel">[大促VI:{v.useVI}]</span>}
                                              {v.brandAppearance && <span className="ml-1 text-gravel">[{BRAND_APPEARANCE_LABEL[v.brandAppearance]}]</span>}
                                              {v.description && <span className="ml-1 text-fog">- {v.description}</span>}
                                              {v.benefits && v.benefits.length > 0 && (
                                                <div className="ml-6 mt-0.5 text-gravel">
                                                  利益点: {v.benefits.map((b) => b.benefit + (b.validPeriod ? `(生效周期:${b.validPeriod})` : '')).join('、')}
                                                </div>
                                              )}
                                              {v.timeSlots && v.timeSlots.length > 0 && (
                                                <div className="ml-6 mt-0.5 text-gravel">
                                                  投放: {v.timeSlots.map((ts) => `${ts.startYear}/${ts.startMonth}/${ts.startDay}-${ts.endYear}/${ts.endMonth}/${ts.endDay}(${ts.marketingGoal})`).join('、')}
                                                </div>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <span className="text-xs text-fog pl-3">无版本数据</span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-xs text-fog">无</span>
                            )}
                          </div>

                          {/* 全局投放周期 */}
                          <div>
                            <div className="vl-label mb-2">全局投放周期</div>
                            {d.timeSlots && d.timeSlots.length > 0 ? (
                              <div className="space-y-1">
                                {d.timeSlots.map((ts, i) => (
                                  <div key={i} className="text-xs text-warm-black bg-parchment rounded-[16px] px-3 py-1.5 border border-pale-gray">
                                    {ts.startYear}/{ts.startMonth}/{ts.startDay} - {ts.endYear}/{ts.endMonth}/{ts.endDay}
                                    <span className="ml-2 text-gravel">| {ts.marketingGoal}</span>
                                    {ts.materialNames && ts.materialNames.length > 0 && (
                                      <span className="ml-2 text-signal-blue">| 投放素材: {ts.materialNames.join(', ')}</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-fog">无</span>
                            )}
                          </div>

                          {/* 城市资源 */}
                          <div>
                            <div className="vl-label mb-2">城市及资源类型</div>
                            {d.customCities && d.customCities.length > 0 ? (
                              <div className="space-y-2">
                                {d.customCities.map((c, idx) => {
                                  const isNational = c.isNational;
                                  const resourceTypeList = isNational ? NATIONAL_RESOURCE_TYPES : CITY_RESOURCE_TYPES;
                                  const showSelectAll = CAN_SELECT_ALL_UNITS.includes(d.businessUnit);
                                  return (
                                    <div key={idx} className="vl-card p-4">
                                      <div className="flex items-center gap-2 mb-2">
                                        <span className={cn(
                                          'vl-tag text-[11px]',
                                          isNational ? 'bg-powder text-signal-blue border-signal-blue' : 'bg-powder text-cinder'
                                        )}>{c.province || '未分类'}</span>
                                        <span className="text-sm font-medium text-warm-black flex-1">{c.city}</span>
                                        {!isNational && c.priority && (
                                          <span className={cn(
                                            'vl-tag text-[11px]',
                                            c.priority === 'P0' ? 'bg-status-danger-bg text-status-danger border-status-danger-border' : 'bg-status-warn-bg text-status-warn border-status-warn-border'
                                          )}>
                                            {c.priority}
                                          </span>
                                        )}
                                        {showSelectAll && (
                                          <button type="button" onClick={() => selectAllRTs(d, idx)}
                                            className={cn(
                                              'vl-tag text-[11px] font-medium cursor-pointer transition-all',
                                              (isNational ? NATIONAL_RESOURCE_TYPES : CITY_RESOURCE_TYPES.filter((rt) => rt !== OTHER_RT)).every((rt) => c.resourceTypes.includes(rt))
                                                ? 'bg-status-danger text-white border-status-danger' : 'bg-parchment text-status-danger border-pale-gray hover:border-status-danger'
                                            )}>
                                            全选（请谨慎选择）
                                          </button>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap gap-1.5">
                                        {resourceTypeList.map((rt) => (
                                          <button key={rt} type="button" onClick={() => toggleCityRT(d, idx, rt)}
                                            className={cn(
                                              'vl-tag text-xs cursor-pointer transition-all',
                                              c.resourceTypes.includes(rt)
                                                ? 'vl-tag-selected' : ''
                                            )}>
                                            {rt}
                                          </button>
                                        ))}
                                      </div>
                                      {!isNational && c.resourceTypes.includes(OTHER_RT) && (
                                        <input value={c.otherResourceDescription || ''} onChange={(e) => setCityOtherDesc(d, idx, e.target.value)}
                                          placeholder="请指定定向媒体/区域" className="vl-input mt-2 w-full text-sm py-2" />
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-xs text-fog">无</span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-fog text-sm">暂无数据</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editingDemand && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={() => setEditingDemand(null)}>
          <div className="bg-parchment rounded-[24px] border border-pale-gray shadow-modal w-full max-w-lg mx-4 p-6 space-y-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="vl-heading text-2xl">编辑需求</h3>
              <button onClick={() => setEditingDemand(null)} className="text-fog hover:text-warm-black transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gravel mb-1.5">业务方</label>
                <select value={editForm.businessUnit || ''} onChange={(e) => setEditForm({ ...editForm, businessUnit: e.target.value as BusinessUnit })}
                  className="vl-select w-full">
                  {BUSINESS_UNITS.map((bu) => <option key={bu} value={bu}>{bu}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gravel mb-1.5">项目名称</label>
                <input value={editForm.projectName || ''} onChange={(e) => setEditForm({ ...editForm, projectName: e.target.value })}
                  className="vl-input w-full" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gravel mb-1.5">状态</label>
                <select value={editForm.status || ''} onChange={(e) => setEditForm({ ...editForm, status: e.target.value as DemandRecord['status'] })}
                  className="vl-select w-full">
                  {DEMAND_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gravel mb-1.5">PM</label>
                <select value={editForm.pm || ''} onChange={(e) => setEditForm({ ...editForm, pm: e.target.value })}
                  className="vl-select w-full">
                  <option value="">未分配</option>
                  {PM_OPTIONS.map((pm) => <option key={pm} value={pm}>{pm}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button onClick={() => setEditingDemand(null)} className="vl-btn vl-btn-ghost text-sm">取消</button>
              <button onClick={handleEditSubmit} className="vl-btn vl-btn-primary text-sm">保存</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete !== null}
        title="删除需求"
        message="确定删除此需求？此操作不可撤销。"
        confirmLabel="删除"
        danger
        onConfirm={() => { if (confirmDelete) remove(confirmDelete); setConfirmDelete(null); }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
