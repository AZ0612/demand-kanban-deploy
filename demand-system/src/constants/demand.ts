import type { BusinessUnit, MaterialForm, MarketingGoal, BrandAppearance, CustomCityEntry, CityPriority, ResourceType } from '@/types';

/** 判断某个城市分组是否已全部存在于当前列表中 */
export function isGroupActive(existing: CustomCityEntry[], group: { province: string; city: string }[]): boolean {
  if (group.length === 0) return false;
  const existingSet = new Set(existing.map((c) => `${c.province}-${c.city}`));
  return group.every((c) => existingSet.has(`${c.province}-${c.city}`));
}

/** Toggle 模式：如果分组城市全部存在则移除，否则添加缺失的 */
export function toggleCityGroup(existing: CustomCityEntry[], group: { province: string; city: string }[]): CustomCityEntry[] {
  const active = isGroupActive(existing, group);
  if (active) {
    // 移除该分组所有城市
    const removeSet = new Set(group.map((c) => `${c.province}-${c.city}`));
    return existing.filter((c) => !removeSet.has(`${c.province}-${c.city}`));
  }
  // 添加缺失的城市
  const existingSet = new Set(existing.map((c) => `${c.province}-${c.city}`));
  const toAdd = group.filter((c) => !existingSet.has(`${c.province}-${c.city}`)).map((c) => ({
    province: c.province, city: c.city, priority: '' as CityPriority, resourceTypes: [] as ResourceType[],
  }));
  return [...existing, ...toAdd];
}

export const BUSINESS_UNITS: BusinessUnit[] = [
  '淘宝品牌', '天猫品牌', '全明星-娱乐营销',
  '年轻人群营销 无限派对-高校',
  '整合营销（wendy）-惊喜盒子', '整合营销（wendy）-升温项目',
  '整合营销（米傲）-天猫榜单', '整合营销（米傲）-购物清单',
  '整合营销（卓尔）-会员购物金', '整合营销（卓尔）-周四会员日', '整合营销（卓尔）-1元预约',
  '整合营销（郑邦）-超级爆款', '整合营销（郑邦）-爆款盛典',
  '整合营销(00)-超级品类周',
  '内容', '淘宝直播',
  '快消行业', '食品行业',
  '特色IP-新品内容', '特色IP-小黑盒', '特色IP-U先试用',
  '特色IP-品牌超级会员日', '特色IP-超级新品计划',
  '特色IP-618超级大客计划', '特色IP-超级品牌福利社',
  '即时零售', '家装', '3C', '百补', '88VIP', '天合', '中国宝贝', '新媒体',
];

export const MATERIAL_FORMS: MaterialForm[] = ['视频-短视频', '视频-长视频', '图片-静态图', '图片-GIF', '直播切片', '其他'];

export const BRAND_APPEARANCE_OPTIONS: { value: BrandAppearance; label: string; hint?: string }[] = [
  { value: '是', label: '是', hint: '请联系PM提交双A计划审核' },
  { value: '否-多商家集合', label: '否，会出现多商家集合' },
  { value: '否-不会出现商家logo', label: '否，不会出现商家logo' },
];

export const MARKETING_GOALS: MarketingGoal[] = ['大促', '品宣-代言人', '日常/长线推广', '整合营销IP-线下事件营销', '整合营销IP-线上招商', '整合营销IP-利益点传播', '商家联合', '新媒体传播', '品宣-产品升级/更新', '品宣-节点营销', '行业S级活动', '行业A级活动'];

export const TIER1_CITIES = [
  { province: '北京', city: '北京' }, { province: '上海', city: '上海' },
  { province: '广东', city: '广州' }, { province: '广东', city: '深圳' }, { province: '四川', city: '成都' },
];

export const NEW_TIER1_CITIES = [
  { province: '重庆', city: '重庆' }, { province: '湖北', city: '武汉' },
  { province: '湖南', city: '长沙' }, { province: '江苏', city: '南京' }, { province: '陕西', city: '西安' },
  { province: '天津', city: '天津' }, { province: '河南', city: '郑州' }, { province: '江苏', city: '苏州' },
  { province: '广东', city: '东莞' }, { province: '浙江', city: '宁波' }, { province: '福建', city: '厦门' },
];

export const OTHER_CITIES = [
  { province: '云南', city: '昆明' }, { province: '辽宁', city: '沈阳' }, { province: '黑龙江', city: '哈尔滨' },
  { province: '吉林', city: '长春' }, { province: '辽宁', city: '大连' }, { province: '贵州', city: '贵阳' },
  { province: '浙江', city: '温州' }, { province: '广西', city: '南宁' }, { province: '浙江', city: '金华' },
  { province: '河北', city: '保定' }, { province: '山东', city: '临沂' }, { province: '山东', city: '潍坊' },
  { province: '浙江', city: '台州' }, { province: '浙江', city: '绍兴' }, { province: '江苏', city: '无锡' },
  { province: '江苏', city: '徐州' }, { province: '江苏', city: '南通' }, { province: '江苏', city: '常州' },
  { province: '广东', city: '江门' }, { province: '广东', city: '汕头' }, { province: '广东', city: '珠海' },
  { province: '山东', city: '烟台' }, { province: '广东', city: '佛山' }, { province: '山东', city: '青岛' },
  { province: '安徽', city: '合肥' }, { province: '河北', city: '石家庄' }, { province: '福建', city: '福州' },
  { province: '山东', city: '济南' }, { province: '福建', city: '泉州' }, { province: '广东', city: '惠州' },
  { province: '江西', city: '南昌' }, { province: '浙江', city: '嘉兴' }, { province: '广东', city: '中山' },
  { province: '河北', city: '邯郸' }, { province: '山西', city: '太原' }, { province: '河北', city: '唐山' },
  { province: '江西', city: '赣州' }, { province: '山东', city: '济宁' }, { province: '河北', city: '廊坊' },
  { province: '浙江', city: '湖州' }, { province: '四川', city: '绵阳' }, { province: '海南', city: '海口' },
  { province: '新疆', city: '乌鲁木齐' }, { province: '广东', city: '揭阳' }, { province: '山东', city: '泰安' },
  { province: '河北', city: '邢台' }, { province: '河南', city: '南阳' }, { province: '内蒙古', city: '包头' },
  { province: '河北', city: '沧州' }, { province: '福建', city: '宁德' }, { province: '河北', city: '张家口' },
  { province: '浙江', city: '衢州' }, { province: '江苏', city: '盐城' }, { province: '江苏', city: '扬州' },
  { province: '江苏', city: '泰州' }, { province: '福建', city: '漳州' },
];
