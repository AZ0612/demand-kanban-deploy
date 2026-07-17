import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { Send, Save, Plus, AlertCircle, Upload, Download, X, Link as LinkIcon, Trash2, FileText } from 'lucide-react';
import { useDemands, fetchJson } from '@/hooks/useApi';
import { OTHER_RT, CITY_RESOURCE_TYPES, NATIONAL_RESOURCE_TYPES } from '@/types';
import {
  BUSINESS_UNITS, TIER1_CITIES, NEW_TIER1_CITIES, OTHER_CITIES,
} from '@/constants/demand';
import MaterialFormCard from '@/components/demand/MaterialFormCard';
import DeliveryScheduleEditor, { isTooClose } from '@/components/demand/DeliveryScheduleEditor';
import CityResourceEditor from '@/components/demand/CityResourceEditor';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import type {
  BusinessUnit, MarketingGoal, ResourceType, TimeSlot,
  MaterialFormEntry, CreativeVersion, BenefitEntry, CustomCityEntry, CityPriority, MediaUpload,
  DemandRecord, ProjectLink,
} from '@/types';
import * as XLSX from 'xlsx';

function useLocalStorage<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : initial; } catch { return initial; }
  });
  const set = useCallback((v: T | ((p: T) => T)) => {
    setValue((prev) => { const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v; localStorage.setItem(key, JSON.stringify(next)); return next; });
  }, [key]);
  return [value, set];
}

/** 创建一个空版本 */
function makeEmptyVersion(vNum: number): CreativeVersion {
  return {
    versionLabel: `v${vNum}`,
    content: '',
    useVI: '是',
    brandAppearance: '否-不会出现商家logo',
    description: '',
    benefits: [],
    timeSlots: [],
  };
}

export default function DemandCollection() {
  const { create, update } = useDemands();
  const [filler, setFiller] = useLocalStorage<string>('ds_filler', '');
  const [businessUnit, setBusinessUnit] = useLocalStorage<BusinessUnit>('ds_bu', '天猫品牌');
  const [projectName, setProjectName] = useLocalStorage<string>('ds_project', '');
  const [materialForms, setMaterialForms] = useLocalStorage<MaterialFormEntry[]>('ds_forms', []);
  const [timeSlots, setTimeSlots] = useLocalStorage<TimeSlot[]>('ds_slots', []);
  const [deliveryMode, setDeliveryMode] = useLocalStorage<'full_cycle' | 'phased'>('ds_dm', 'full_cycle');
  const [customCities, setCustomCities] = useLocalStorage<CustomCityEntry[]>('ds_cc', []);
  const [projectLinks, setProjectLinks] = useLocalStorage<ProjectLink[]>('ds_links', []);
  const [draftId, setDraftId] = useLocalStorage<string | null>('ds_draft_id', null);

  // Migrate old localStorage data: ensure every materialForm entry has a versions array
  useEffect(() => {
    localStorage.removeItem('ds_mcontents');
    localStorage.removeItem('ds_benefits');
    const needsMigration = materialForms.some((mf) => !mf.versions || mf.versions.length === 0);
    if (needsMigration) {
      const migrated = materialForms.map((mf) => {
        if (mf.versions && mf.versions.length > 0) return mf;
        const count = Math.max(mf.versionCount || 1, 1);
        const versions: CreativeVersion[] = [];
        for (let i = 0; i < count; i++) {
          versions.push(makeEmptyVersion(i + 1));
        }
        return { ...mf, versions };
      });
      setMaterialForms(migrated);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [previewMedia, setPreviewMedia] = useState<MediaUpload | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const availableMaterialNames = useMemo(() => {
    const names: string[] = [];
    for (const mf of materialForms) {
      if (!mf.materialName || !mf.materialName.trim()) continue;
      const count = Math.max(mf.versionCount || 1, 1);
      if (count <= 1) {
        names.push(mf.materialName);
      } else {
        for (let v = 1; v <= count; v++) {
          names.push(`${mf.materialName} v${v}`);
        }
      }
    }
    return names;
  }, [materialForms]);

  useEffect(() => {
    setTimeSlots((prev) => {
      let changed = false;
      const next = prev.map((slot) => {
        if (!slot.materialNames || slot.materialNames.length === 0) return slot;
        const filtered = slot.materialNames.filter((n) => availableMaterialNames.includes(n));
        if (filtered.length !== slot.materialNames.length) {
          changed = true;
          return { ...slot, materialNames: filtered };
        }
        return slot;
      });
      return changed ? next : prev;
    });
  }, [availableMaterialNames]);

  const getFormData = useCallback(() => ({
    businessUnit, projectName, projectLinks, materialForms, timeSlots, customCities, filler,
    cities: customCities.filter((c) => c.city.trim()).map((c) => ({
      city: c.city.trim(), priority: c.priority, resourceTypes: c.resourceTypes, otherResourceDescription: c.otherResourceDescription,
    })),
  }), [businessUnit, projectName, projectLinks, materialForms, timeSlots, customCities, filler]);

  const saveDraft = useCallback(async (showFeedback = false) => {
    if (!filler.trim()) return;
    if (showFeedback) setSaving(true);
    try {
      const formData = getFormData();
      const payload = { ...formData, status: 'draft' as const, modificationCount: 0 };
      if (draftId) {
        await update(draftId, payload);
      } else {
        const res = await create(payload);
        setDraftId(res.id);
      }
      setLastSaved(new Date().toLocaleTimeString());
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '';
      if (msg.includes('不能回退为草稿') || msg.includes('管理员权限') || msg.includes('管理员会话已过期')) {
        setDraftId(null);
      }
    } finally {
      if (showFeedback) setSaving(false);
    }
  }, [filler, draftId, getFormData, create, update, setDraftId]);

  useEffect(() => {
    if (!filler.trim()) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => { saveDraft(false); }, 3000);
    return () => { if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current); };
  }, [businessUnit, projectName, materialForms, timeSlots, customCities, filler, saveDraft]);

  useEffect(() => {
    if (!filler.trim() || !draftId) return;
    fetchJson<DemandRecord>(`/api/demands/${draftId}`)
      .then((d) => {
        if (d.status !== 'draft') { setDraftId(null); return; }
        if (d.businessUnit) setBusinessUnit(d.businessUnit);
        if (d.projectName) setProjectName(d.projectName);
        if (d.materialForms?.length) setMaterialForms(d.materialForms);
        if (d.timeSlots?.length) setTimeSlots(d.timeSlots);
        if (d.customCities?.length) setCustomCities(d.customCities);
                if (d.projectLinks?.length) setProjectLinks(d.projectLinks);
      })
      .catch(() => { setDraftId(null); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Material form operations ──
  const addMaterialForm = () => setMaterialForms((prev) => [...prev, {
    form: '视频-短视频', versionCount: 1, materialName: '', demoFiles: [],
    versions: [makeEmptyVersion(1)],
  }]);
  const updateMaterialForm = (idx: number, field: keyof MaterialFormEntry, val: string | number) => {
    setMaterialForms((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val };
      if (field === 'versionCount') {
        const newCount = Math.max(val as number || 1, 1);
        const current = next[idx].versions || [];
        if (newCount > current.length) {
          const added: CreativeVersion[] = [];
          for (let i = current.length; i < newCount; i++) { added.push(makeEmptyVersion(i + 1)); }
          next[idx] = { ...next[idx], versions: [...current, ...added] };
        } else if (newCount < current.length) {
          next[idx] = { ...next[idx], versions: current.slice(0, newCount) };
        }
      }
      return next;
    });
  };
  const removeMaterialForm = (idx: number) => setMaterialForms((prev) => prev.filter((_, i) => i !== idx));

  const updateVersion = (formIdx: number, vIdx: number, field: keyof CreativeVersion, val: string) => {
    setMaterialForms((prev) => {
      const next = [...prev];
      const versions = [...(next[formIdx].versions || [])];
      versions[vIdx] = { ...versions[vIdx], [field]: val };
      next[formIdx] = { ...next[formIdx], versions };
      return next;
    });
  };

  const addVersionBenefit = (formIdx: number, vIdx: number) => {
    setMaterialForms((prev) => {
      const next = [...prev];
      const versions = [...(next[formIdx].versions || [])];
      const v = { ...versions[vIdx], benefits: [...(versions[vIdx].benefits || []), { benefit: '', validPeriod: '' }] };
      versions[vIdx] = v;
      next[formIdx] = { ...next[formIdx], versions };
      return next;
    });
  };
  const updateVersionBenefit = (formIdx: number, vIdx: number, bIdx: number, field: keyof BenefitEntry, val: string) => {
    setMaterialForms((prev) => {
      const next = [...prev];
      const versions = [...(next[formIdx].versions || [])];
      const benefits = [...(versions[vIdx].benefits || [])];
      benefits[bIdx] = { ...benefits[bIdx], [field]: val };
      versions[vIdx] = { ...versions[vIdx], benefits };
      next[formIdx] = { ...next[formIdx], versions };
      return next;
    });
  };
  const removeVersionBenefit = (formIdx: number, vIdx: number, bIdx: number) => {
    setMaterialForms((prev) => {
      const next = [...prev];
      const versions = [...(next[formIdx].versions || [])];
      versions[vIdx] = { ...versions[vIdx], benefits: versions[vIdx].benefits.filter((_, i) => i !== bIdx) };
      next[formIdx] = { ...next[formIdx], versions };
      return next;
    });
  };

  const handleDemoUpload = (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const url = evt.target!.result as string;
        const mediaType: 'image' | 'video' = file.type.startsWith('video/') ? 'video' : 'image';
        const upload: MediaUpload = { name: file.name, type: mediaType, url };
        setMaterialForms((prev) => {
          const next = [...prev];
          next[idx] = { ...next[idx], demoFiles: [...(next[idx].demoFiles || []), upload] };
          return next;
        });
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const removeDemoFile = (formIdx: number, fileIdx: number) => {
    setMaterialForms((prev) => {
      const next = [...prev];
      const files = [...(next[formIdx].demoFiles || [])];
      files.splice(fileIdx, 1);
      next[formIdx] = { ...next[formIdx], demoFiles: files };
      return next;
    });
  };

  // ── Global time slot operations ──
  const addTimeSlot = () => {
    const now = new Date();
    setTimeSlots((prev) => [...prev, {
      startYear: now.getFullYear(), startMonth: now.getMonth() + 1, startDay: 1,
      endYear: now.getFullYear(), endMonth: now.getMonth() + 1, endDay: 30,
      marketingGoal: '大促' as MarketingGoal,
      materialNames: [],
    }]);
  };
  const updateTimeSlot = (idx: number, field: keyof TimeSlot, val: number | string) => {
    setTimeSlots((prev) => { const next = [...prev]; next[idx] = { ...next[idx], [field]: val } as TimeSlot; return next; });
  };
  const toggleTimeSlotMaterial = (idx: number, name: string) => {
    setTimeSlots((prev) => {
      const next = [...prev];
      const slot = { ...next[idx], materialNames: [...(next[idx].materialNames || [])] };
      if (slot.materialNames.includes(name)) {
        slot.materialNames = slot.materialNames.filter((n) => n !== name);
      } else {
        slot.materialNames.push(name);
      }
      next[idx] = slot;
      return next;
    });
  };
  const removeTimeSlot = (idx: number) => setTimeSlots((prev) => prev.filter((_, i) => i !== idx));

  // ── Delivery mode handling ──
  const handleSetDeliveryMode = (mode: 'full_cycle' | 'phased') => {
    setDeliveryMode(mode);
    if (mode === 'full_cycle') {
      setTimeSlots((prev) => {
        if (prev.length === 0) {
          const now = new Date();
          return [{
            startYear: now.getFullYear(), startMonth: now.getMonth() + 1, startDay: 1,
            endYear: now.getFullYear(), endMonth: now.getMonth() + 1, endDay: 30,
            marketingGoal: '大促' as MarketingGoal,
            materialNames: [],
          }];
        }
        return [{ ...prev[0], materialNames: [] }];
      });
    }
  };

  useEffect(() => {
    if (deliveryMode === 'full_cycle' && timeSlots.length === 0) {
      const now = new Date();
      setTimeSlots([{
        startYear: now.getFullYear(), startMonth: now.getMonth() + 1, startDay: 1,
        endYear: now.getFullYear(), endMonth: now.getMonth() + 1, endDay: 30,
        marketingGoal: '大促' as MarketingGoal,
        materialNames: [],
      }]);
    }
  }, [deliveryMode]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── City operations ──
  const toggleCustomCityRT = (idx: number, rt: ResourceType) => {
    setCustomCities((prev) => {
      const next = [...prev]; const c = { ...next[idx] };
      if (c.resourceTypes.includes(rt)) {
        c.resourceTypes = c.resourceTypes.filter((r) => r !== rt);
        if (rt === OTHER_RT) c.otherResourceDescription = '';
      } else { c.resourceTypes = [...c.resourceTypes, rt]; }
      next[idx] = c; return next;
    });
  };
  const setCustomCityOtherDesc = (idx: number, desc: string) => {
    setCustomCities((prev) => { const next = [...prev]; next[idx] = { ...next[idx], otherResourceDescription: desc }; return next; });
  };
  const removeCustomCity = (idx: number) => setCustomCities((prev) => prev.filter((_, i) => i !== idx));
  const setCityPriority = (idx: number, priority: CityPriority) => {
    setCustomCities((prev) => {
      const next = [...prev];
      const clearResources = !priority;
      next[idx] = { ...next[idx], priority, resourceTypes: clearResources ? [] : next[idx].resourceTypes };
      return next;
    });
  };

  const replaceCustomCities = (cities: CustomCityEntry[]) => setCustomCities(cities);

  const selectAllCityRT = (idx: number) => {
    setCustomCities((prev) => {
      const next = [...prev];
      const c = { ...next[idx] };
      const isNational = c.isNational;
      const selectable = isNational
        ? NATIONAL_RESOURCE_TYPES
        : CITY_RESOURCE_TYPES.filter((rt) => rt !== OTHER_RT);
      const allSelected = selectable.every((rt) => c.resourceTypes.includes(rt));
      if (allSelected) {
        c.resourceTypes = c.resourceTypes.filter((r) => !selectable.includes(r));
      } else {
        const toAdd = selectable.filter((rt) => !c.resourceTypes.includes(rt));
        c.resourceTypes = [...c.resourceTypes, ...toAdd];
      }
      next[idx] = c;
      return next;
    });
  };

  const clearDraft = useCallback(() => {
    setBusinessUnit('天猫品牌'); setProjectName('');
    setMaterialForms([]);
    setTimeSlots([]); setDeliveryMode('full_cycle'); setCustomCities([]);
    setProjectLinks([]); setDraftId(null);
    localStorage.removeItem('ds_bu'); localStorage.removeItem('ds_project');
    localStorage.removeItem('ds_forms');
    localStorage.removeItem('ds_slots'); localStorage.removeItem('ds_dm');
    localStorage.removeItem('ds_cc'); localStorage.removeItem('ds_links'); localStorage.removeItem('ds_draft_id');
  }, [setBusinessUnit, setProjectName, setMaterialForms, setTimeSlots, setDeliveryMode, setCustomCities, setProjectLinks, setDraftId]);

  const handleSubmit = async () => {
    // 1. 填写人必填
    if (!filler.trim()) { setError('请填写填写人姓名'); return; }
    // 2. 项目名称必填
    if (!projectName.trim()) { setError('请填写项目名称'); return; }
    // 3. 至少一条素材信息
    if (materialForms.length === 0) { setError('请添加至少一条素材信息'); return; }
    // 4. 素材名称必填
    const noNameForm = materialForms.find((mf) => !mf.materialName || !mf.materialName.trim());
    if (noNameForm) { setError('每条素材必须填写素材名称'); return; }
    // 5. 至少一条投放周期
    if (timeSlots.length === 0) { setError('请添加至少一条投放版本安排'); return; }
    // 6. 投放结束日期必须晚于起始日期
    const reversedSlot = timeSlots.find((ts) => {
      const start = new Date(ts.startYear, ts.startMonth - 1, ts.startDay);
      const end = new Date(ts.endYear, ts.endMonth - 1, ts.endDay);
      return end <= start;
    });
    if (reversedSlot) {
      setError('投放结束日期必须晚于起始日期');
      return;
    }
    // 7. 投放起始日期距今 > 10天
    const tooCloseSlot = timeSlots.find((ts) => isTooClose(ts));
    if (tooCloseSlot) {
      setError('投放起始日期距离当下≤10天，无法上刊，请延后选择');
      return;
    }
    // 8. 每个素材版本的创意内容必填
    const incompleteVersion = materialForms.find((mf) =>
      (mf.versions || []).some((v) => !v.content || !v.content.trim())
    );
    if (incompleteVersion) {
      const name = incompleteVersion.materialName || incompleteVersion.form;
      setError(`素材"${name}"有版本未填写创意内容，请补充后再提交`);
      return;
    }
    // 9. 每个素材版本的核心利益点必填
    const noBenefitVersion = materialForms.find((mf) =>
      (mf.versions || []).some((v) => !v.benefits || v.benefits.length === 0 || v.benefits.every((b) => !b.benefit.trim()))
    );
    if (noBenefitVersion) {
      const name = noBenefitVersion.materialName || noBenefitVersion.form;
      setError(`素材"${name}"有版本未填写核心利益点，请补充后再提交`);
      return;
    }
    // 10. 至少选择一个城市/全国
    if (customCities.length === 0) { setError('请选择至少一个城市或全国'); return; }
    // 11. 每个非全国城市必须选等级
    const noPriorityCity = customCities.find((c) => !c.isNational && !c.priority);
    if (noPriorityCity) {
      setError(`城市"${noPriorityCity.city}"未选择等级（P0/P1）`);
      return;
    }
    // 12. 每个城市至少选一种资源类型
    const noRTCity = customCities.find((c) => c.resourceTypes.length === 0);
    if (noRTCity) {
      setError(`城市"${noRTCity.city}"未选择任何资源类型`);
      return;
    }
    // 13. 选了"其他"资源类型必须填写说明
    const noDescCity = customCities.find((c) => c.resourceTypes.includes(OTHER_RT) && !c.otherResourceDescription?.trim());
    if (noDescCity) {
      setError(`城市"${noDescCity.city}"选了"其他"资源类型但未填写说明`);
      return;
    }
    setSubmitting(true); setError(null); setSuccess(false);
    try {
      const formData = getFormData();
      const payload = { ...formData, status: 'submitted' as const, modificationCount: 0 };
      if (draftId) {
        await update(draftId, payload);
      } else {
        await create(payload);
      }
      setSuccess(true); clearDraft();
      setTimeout(() => setSuccess(false), 3000);
    } catch (e: unknown) { const msg = e instanceof Error ? e.message : '提交失败，请重试'; setError(msg); } finally { setSubmitting(false); }
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target!.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws);
        if (rows.length === 0) { setError('Excel 文件为空'); return; }
        const errors: string[] = [];
        const promises = rows.map((row, i) => {
          const rowLabel = `第${i + 2}行`;
          const bu = row['业务方'];
          const pn = row['项目名称']?.trim();
          if (!bu) { errors.push(`${rowLabel}：缺少业务方`); return null; }
          if (!pn) { errors.push(`${rowLabel}：缺少项目名称`); return null; }
          if (!BUSINESS_UNITS.includes(bu as BusinessUnit)) { errors.push(`${rowLabel}：业务方"${bu}"不在允许的枚举值内`); return null; }
          const cities = (row['城市'] || '').split(/[,，、]/).filter(Boolean).map((city: string) => {
            const c = city.trim();
            const known = [...TIER1_CITIES, ...NEW_TIER1_CITIES, ...OTHER_CITIES].find((x) => x.city === c);
            return { province: known?.province || '未分类', city: c, priority: '' as CityPriority, resourceTypes: [] as ResourceType[] };
          });
          const rts = (row['资源类型'] || '').split(/[,，、]/).filter(Boolean) as ResourceType[];
          if (cities.length > 0 && rts.length > 0) {
            cities.forEach((c) => { c.resourceTypes = rts.filter((rt) => CITY_RESOURCE_TYPES.includes(rt) || NATIONAL_RESOURCE_TYPES.includes(rt)); });
          }
          return create({
            businessUnit: bu as BusinessUnit, projectName: pn,
            materialForms: [], timeSlots: [], customCities: cities,
            cities: cities.filter((c) => c.city.trim()).map((c) => ({ city: c.city, priority: c.priority, resourceTypes: c.resourceTypes })),
            status: 'submitted', modificationCount: 0, filler: filler || row['填写人'] || '',
          });
        }).filter(Boolean);
        if (errors.length > 0) { setError(`导入校验失败：\n${errors.join('\n')}`); if (promises.length === 0) return; }
        Promise.all(promises).then(() => {
          setSuccess(true);
          setError(errors.length > 0 ? `部分行跳过：\n${errors.join('\n')}` : null);
          setTimeout(() => setSuccess(false), 3000);
        }).catch((err) => { setError('导入失败：' + (err.message || '未知错误')); });
      } catch { setError('Excel 解析失败，请检查文件格式'); }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const downloadTemplate = () => {
    const headers = ['业务方', '项目名称', '年份', '城市', '资源类型', '填写人'];
    const example = ['天猫品牌', '双十一大促', '2026', '北京,上海,广州', '分众楼宇（商务+社区）,户外LED', '张三'];
    const ws = XLSX.utils.aoa_to_sheet([headers, example]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '需求模板');
    XLSX.writeFile(wb, '需求导入模板.xlsx');
  };

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 3 }, (_, i) => currentYear + i);

  const [activeVersionTabs, setActiveVersionTabs] = useState<Record<number, number>>({});
  const getActiveTab = (formIdx: number) => activeVersionTabs[formIdx] ?? 0;
  const setActiveTab = (formIdx: number, tab: number) => setActiveVersionTabs((prev) => ({ ...prev, [formIdx]: tab }));

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="vl-card p-8">
        <h2 className="vl-heading text-[32px] mb-1">需求填写</h2>
        <p className="text-sm text-gravel mb-6">填写以下信息提交你的投放需求</p>

        <div className="space-y-6">
          {/* ── 填写人 ── */}
          <div className="vl-section">
            <div className="vl-label mb-2">填写人</div>
            <div className="flex items-center gap-3">
              <input value={filler} onChange={(e) => setFiller(e.target.value)}
                className="vl-input flex-1"
                placeholder="请输入姓名" />
              <button onClick={() => fileInputRef.current?.click()} className="vl-btn vl-btn-outline text-xs">
                <Upload className="w-3.5 h-3.5" />导入
              </button>
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleImportExcel} />
            </div>
          </div>

          {/* ── 业务方 ── */}
          <div className="vl-section">
            <div className="vl-label mb-2">业务方</div>
            <select value={businessUnit} onChange={(e) => setBusinessUnit(e.target.value as BusinessUnit)}
              className="vl-select w-full">
              {BUSINESS_UNITS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>

          {/* ── 项目名称 ── */}
          <div className="vl-section">
            <div className="vl-label mb-2">项目名称</div>
            <input value={projectName} onChange={(e) => setProjectName(e.target.value)}
              className="vl-input w-full" placeholder="输入项目名称" />
            {/* 项目背景文档链接 */}
            <div className="mt-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-gravel font-medium">项目背景文档</span>
                <button onClick={() => setProjectLinks((prev) => [...prev, { label: '', url: '' }])}
                  className="vl-btn vl-btn-outline text-xs py-1 px-2.5 gap-1">
                  <LinkIcon className="w-3 h-3" />添加链接
                </button>
              </div>
              {projectLinks.length > 0 && (
                <div className="space-y-2">
                  {projectLinks.map((link, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <FileText className="w-3.5 h-3.5 text-gravel shrink-0" />
                      <input value={link.label} onChange={(e) => {
                        const next = [...projectLinks]; next[idx] = { ...next[idx], label: e.target.value }; setProjectLinks(next);
                      }} className="vl-input text-xs py-1.5 px-2.5 w-28 shrink-0" placeholder="标签，如：项目简报" />
                      <input value={link.url} onChange={(e) => {
                        const next = [...projectLinks]; next[idx] = { ...next[idx], url: e.target.value }; setProjectLinks(next);
                      }} className="vl-input text-xs py-1.5 px-2.5 flex-1" placeholder="粘贴钉钉文档/PPT/PDF链接" />
                      <button onClick={() => setProjectLinks((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-fog hover:text-status-danger p-1 transition-colors shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── 素材信息 ── */}
          <div className="vl-section">
            <div className="flex items-center justify-between mb-2">
              <div className="vl-label">素材信息</div>
              <button onClick={addMaterialForm} className="vl-btn vl-btn-primary text-xs py-2 px-4"><Plus className="w-3.5 h-3.5" />添加素材</button>
            </div>
            <div className="space-y-4">
              {materialForms.map((entry, formIdx) => {
                const versions = entry.versions || [];
                const activeV = Math.max(0, Math.min(getActiveTab(formIdx), Math.max(0, versions.length - 1)));
                const ver = versions[activeV];
                return (
                  <MaterialFormCard
                    key={formIdx}
                    entry={entry}
                    formIdx={formIdx}
                    versions={versions}
                    activeV={activeV}
                    ver={ver}
                    onUpdateForm={updateMaterialForm}
                    onRemoveForm={removeMaterialForm}
                    onUpdateVersion={updateVersion}
                    onAddBenefit={addVersionBenefit}
                    onUpdateBenefit={updateVersionBenefit}
                    onRemoveBenefit={removeVersionBenefit}
                    onDemoUpload={handleDemoUpload}
                    onRemoveDemoFile={removeDemoFile}
                    onSetActiveTab={setActiveTab}
                    onPreviewMedia={setPreviewMedia}
                  />
                );
              })}
            </div>
          </div>

          {/* ── 投放版本安排 ── */}
          <div className="vl-section">
            <div className="vl-label mb-2">投放版本安排</div>
            <DeliveryScheduleEditor
              deliveryMode={deliveryMode}
              timeSlots={timeSlots}
              years={years}
              availableMaterialNames={availableMaterialNames}
              onSetDeliveryMode={handleSetDeliveryMode}
              onAdd={addTimeSlot}
              onUpdate={updateTimeSlot}
              onToggleMaterial={toggleTimeSlotMaterial}
              onRemove={removeTimeSlot}
            />
          </div>

          {/* ── 城市及资源类型 ── */}
          <div className="vl-section">
            <div className="vl-label mb-2">城市及资源类型</div>
            <CityResourceEditor
              customCities={customCities}
              businessUnit={businessUnit}
              onToggleRT={toggleCustomCityRT}
              onSetOtherDesc={setCustomCityOtherDesc}
              onRemove={removeCustomCity}
              onSetPriority={setCityPriority}
              onReplaceCities={replaceCustomCities}
              onSelectAllRT={selectAllCityRT}
            />
          </div>

          {/* Action buttons */}
          {error && (
            <div className="flex items-start gap-2 text-sm text-status-danger bg-status-danger-bg border border-status-danger-border rounded-[16px] px-4 py-3 whitespace-pre-line font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />{error}
            </div>
          )}
          {success && (
            <div className="text-sm font-medium text-status-success bg-status-success-bg border border-status-success-border rounded-[16px] px-4 py-3">操作成功！</div>
          )}
          <div className="pt-2 flex gap-3">
            <button onClick={() => saveDraft(true)} disabled={saving || !filler.trim()}
              className="flex-1 vl-btn vl-btn-ghost text-sm disabled:opacity-30 disabled:cursor-not-allowed">
              <Save className="w-4 h-4" />
              {saving ? '保存中...' : '保存草稿'}
            </button>
            <button onClick={downloadTemplate} className="vl-btn vl-btn-outline text-sm gap-1.5 shrink-0">
              <Download className="w-4 h-4" />导出模板
            </button>
            <button onClick={handleSubmit} disabled={submitting}
              className="flex-1 vl-btn vl-btn-primary text-sm disabled:opacity-60">
              <Send className="w-4 h-4" />
              {submitting ? '提交中...' : '提交需求'}
            </button>
          </div>
          {lastSaved && <div className="text-xs text-fog text-center mt-1">上次保存：{lastSaved}</div>}
        </div>
      </div>

      {/* Media Preview Modal */}
      {previewMedia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setPreviewMedia(null)}>
          <div className="relative max-w-4xl max-h-[90vh] mx-4" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setPreviewMedia(null)} className="absolute -top-10 right-0 text-white hover:text-gray-300">
              <X className="w-6 h-6" />
            </button>
            {previewMedia.type === 'video' ? (
              <video src={previewMedia.url} controls className="max-w-full max-h-[85vh] rounded-[16px]" autoPlay />
            ) : (
              <img src={previewMedia.url} className="max-w-full max-h-[85vh] rounded-[16px]" alt={previewMedia.name} />
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={validationMsg !== null}
        title="提示"
        message={validationMsg || ''}
        confirmLabel="知道了"
        danger={false}
        onConfirm={() => setValidationMsg(null)}
        onCancel={() => setValidationMsg(null)}
      />
    </div>
  );
}
