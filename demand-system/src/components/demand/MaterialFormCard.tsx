import { Plus, Trash2, Upload, X, ZoomIn } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MATERIAL_FORMS, BRAND_APPEARANCE_OPTIONS } from '@/constants/demand';
import type {
  MaterialForm, CreativeVersion, BenefitEntry, MaterialFormEntry, MediaUpload,
} from '@/types';

interface MaterialFormCardProps {
  entry: MaterialFormEntry;
  formIdx: number;
  versions: CreativeVersion[];
  activeV: number;
  ver: CreativeVersion | undefined;
  onUpdateForm: (idx: number, field: keyof MaterialFormEntry, val: string | number) => void;
  onRemoveForm: (idx: number) => void;
  onUpdateVersion: (formIdx: number, vIdx: number, field: keyof CreativeVersion, val: string) => void;
  onAddBenefit: (formIdx: number, vIdx: number) => void;
  onUpdateBenefit: (formIdx: number, vIdx: number, bIdx: number, field: keyof BenefitEntry, val: string) => void;
  onRemoveBenefit: (formIdx: number, vIdx: number, bIdx: number) => void;
  onDemoUpload: (idx: number, e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveDemoFile: (formIdx: number, fileIdx: number) => void;
  onSetActiveTab: (formIdx: number, tab: number) => void;
  onPreviewMedia: (media: MediaUpload) => void;
}

export default function MaterialFormCard({
  entry,
  formIdx,
  versions,
  activeV,
  ver,
  onUpdateForm,
  onRemoveForm,
  onUpdateVersion,
  onAddBenefit,
  onUpdateBenefit,
  onRemoveBenefit,
  onDemoUpload,
  onRemoveDemoFile,
  onSetActiveTab,
  onPreviewMedia,
}: MaterialFormCardProps) {
  return (
    <div className="p-5 rounded-[8px] border border-pale-gray bg-parchment text-warm-black space-y-3">
      {/* Row 1: form + delete */}
      <div className="flex items-center gap-2">
        <select value={entry.form} onChange={(e) => onUpdateForm(formIdx, 'form', e.target.value as MaterialForm)}
          className="vl-select flex-1">
          {MATERIAL_FORMS.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <button onClick={() => onRemoveForm(formIdx)} className="text-fog hover:text-status-danger p-1 transition-colors"><Trash2 className="w-4 h-4" /></button>
      </div>

      {/* Row 2: versionCount + materialName */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gravel mb-1 font-bold" >版本数量</label>
          <input type="number" min={1} max={4} value={Math.min(entry.versionCount || 1, 4)}
            onChange={(e) => onUpdateForm(formIdx, 'versionCount', Math.min(Number(e.target.value) || 1, 4))}
            className="vl-input w-full text-sm py-2" />
        </div>
        <div>
          <label className="block text-xs text-gravel mb-1 font-bold" >素材命名</label>
          <input value={entry.materialName || ''}
            onChange={(e) => onUpdateForm(formIdx, 'materialName', e.target.value)}
            className="vl-input w-full text-sm py-2"
            placeholder="如：TVC-1-何同学转圈版" />
        </div>
      </div>

      {/* Demo upload */}
      <div>
        <label className="block text-xs text-gravel mb-1 font-bold" >Demo 文件（图片/视频）</label>
        <div className="flex flex-wrap gap-2">
          {(entry.demoFiles || []).map((file, fi) => (
            <div key={fi} className="relative group w-20 h-20 rounded-[8px] border border-pale-gray overflow-hidden bg-powder">
              {file.type === 'video' ? (
                <video src={file.url} className="w-full h-full object-cover" muted />
              ) : (
                <img src={file.url} className="w-full h-full object-cover" alt={file.name} />
              )}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                <button onClick={() => onPreviewMedia(file)} className="opacity-0 group-hover:opacity-100 text-white transition-opacity">
                  <ZoomIn className="w-5 h-5" />
                </button>
              </div>
              <button onClick={() => onRemoveDemoFile(formIdx, fi)}
                className="absolute top-0.5 right-0.5 bg-status-danger/80 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          <label className="w-20 h-20 rounded-[8px] border-2 border-dashed border-pale-gray flex flex-col items-center justify-center cursor-pointer hover:border-ember-glow hover:bg-ember-glow/10 transition-colors">
            <Upload className="w-5 h-5 text-stone-slate" />
            <span className="text-[10px] text-stone-slate mt-0.5 font-bold">上传</span>
            <input type="file" accept="image/*,video/*" multiple className="hidden"
              onChange={(e) => onDemoUpload(formIdx, e)} />
          </label>
        </div>
      </div>

      {/* Version tabs — 3D toggle style */}
      {versions.length > 1 && (
        <div className="flex gap-2 border-b-2 border-pale-gray pb-2">
          {versions.map((v, vi) => (
            <button key={vi} type="button" onClick={() => onSetActiveTab(formIdx, vi)}
              className={cn('vl-toggle text-xs',
                activeV === vi ? 'vl-toggle-active' : '')}>
              {v.versionLabel || `v${vi + 1}`}
            </button>
          ))}
        </div>
      )}

      {/* Active version content */}
      {ver && (
        <div className="space-y-3 pl-4 border-l-4 border-ember-glow">
          {/* 创意内容 */}
          <div>
            <label className="block text-xs text-gravel mb-1 font-bold" >创意内容</label>
            <input value={ver.content} onChange={(e) => onUpdateVersion(formIdx, activeV, 'content', e.target.value)}
              className="vl-input w-full text-sm"
              placeholder="请输入创意内容" />
          </div>

          {/* 是否使用大促VI */}
          <div>
            <label className="block text-xs text-gravel mb-1.5 font-bold" >是否使用大促VI</label>
            <div className="flex gap-2">
              {(['是', '否'] as const).map((v) => (
                <button key={v} type="button" onClick={() => onUpdateVersion(formIdx, activeV, 'useVI', v)}
                  className={cn('vl-toggle text-xs',
                    ver.useVI === v ? 'vl-toggle-active' : '')}>
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* 单帧画面是否会出现商家品牌及元素 */}
          <div>
            <label className="block text-xs text-gravel mb-1.5 font-bold" >单帧画面是否会出现商家品牌及元素</label>
            <div className="space-y-1.5">
              {BRAND_APPEARANCE_OPTIONS.map((opt) => (
                <button key={opt.value} type="button" onClick={() => onUpdateVersion(formIdx, activeV, 'brandAppearance', opt.value)}
                  className={cn('w-full text-left px-4 py-2.5 rounded-[8px] text-xs font-bold border-2 transition-all',
                    ver.brandAppearance === opt.value
                      ? 'bg-ember-glow text-white-canvas border-ember-glow'
                      : 'bg-parchment text-warm-black border-pale-gray hover:border-ember-glow')}>
                  <span>{opt.label}</span>
                  {opt.hint && ver.brandAppearance === opt.value && (
                    <span className="ml-2 text-xs opacity-80">{opt.hint}</span>
                  )}
                  {opt.hint && ver.brandAppearance !== opt.value && (
                    <span className="ml-2 text-xs text-fog">{opt.hint}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* 补充说明 */}
          <div>
            <label className="block text-xs text-gravel mb-1 font-bold" >补充说明</label>
            <input value={ver.description || ''} onChange={(e) => onUpdateVersion(formIdx, activeV, 'description', e.target.value)}
              className="vl-input w-full text-sm py-2"
              placeholder="选填，对该素材内容的补充说明" />
          </div>

          {/* 利益点 */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs text-gravel font-bold" >核心利益点</label>
              <button onClick={() => onAddBenefit(formIdx, activeV)} className="vl-btn vl-btn-outline text-[11px] py-1.5 px-3"><Plus className="w-3 h-3" />添加</button>
            </div>
            {ver.benefits.map((b, bIdx) => (
              <div key={bIdx} className="mb-1.5 p-3 rounded-[8px] border border-pale-gray bg-powder">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-fog mb-0.5 font-bold">利益点</label>
                    <input value={b.benefit} onChange={(e) => onUpdateBenefit(formIdx, activeV, bIdx, 'benefit', e.target.value)}
                      className="vl-input w-full text-xs py-1.5 px-3"
                      placeholder="如：满300减50" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-fog mb-0.5 font-bold">生效周期</label>
                    <input value={b.validPeriod} onChange={(e) => onUpdateBenefit(formIdx, activeV, bIdx, 'validPeriod', e.target.value)}
                      className="vl-input w-full text-xs py-1.5 px-3"
                      placeholder="如：6.1-6.18" />
                  </div>
                </div>
                <div className="flex justify-end mt-0.5">
                  <button onClick={() => onRemoveBenefit(formIdx, activeV, bIdx)} className="text-fog hover:text-status-danger p-0.5 transition-colors"><Trash2 className="w-3 h-3" /></button>
                </div>
              </div>
            ))}
          </div>

        </div>
      )}
    </div>
  );
}
