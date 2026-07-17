export type BusinessUnit =
  | '淘宝品牌'
  | '天猫品牌'
  | '全明星-娱乐营销'
  | '年轻人群营销 无限派对-高校'
  | '整合营销（wendy）-惊喜盒子'
  | '整合营销（wendy）-升温项目'
  | '整合营销（米傲）-天猫榜单'
  | '整合营销（米傲）-购物清单'
  | '整合营销（卓尔）-会员购物金'
  | '整合营销（卓尔）-周四会员日'
  | '整合营销（卓尔）-1元预约'
  | '整合营销（郑邦）-超级爆款'
  | '整合营销（郑邦）-爆款盛典'
  | '整合营销(00)-超级品类周'
  | '内容'
  | '淘宝直播'
  | '快消行业'
  | '食品行业'
  | '特色IP-新品内容'
  | '特色IP-小黑盒'
  | '特色IP-U先试用'
  | '特色IP-品牌超级会员日'
  | '特色IP-超级新品计划'
  | '特色IP-618超级大客计划'
  | '特色IP-超级品牌福利社'
  | '即时零售'
  | '家装'
  | '3C'
  | '百补'
  | '88VIP'
  | '天合'
  | '中国宝贝'
  | '新媒体';

export type MaterialForm =
  | '视频-短视频'
  | '视频-长视频'
  | '图片-静态图'
  | '图片-GIF'
  | '直播切片'
  | '其他';

export type MarketingGoal =
  | '大促'
  | '品宣-代言人'
  | '日常/长线推广'
  | '整合营销IP-线下事件营销'
  | '整合营销IP-线上招商'
  | '整合营销IP-利益点传播'
  | '商家联合'
  | '新媒体传播'
  | '品宣-产品升级/更新'
  | '品宣-节点营销'
  | '行业S级活动'
  | '行业A级活动';

export type ResourceType =
  | '分众楼宇（商务+社区）'
  | '户外LED'
  | '地铁'
  | '候车亭'
  | '影院'
  | '校园媒体'
  | '机场'
  | '高铁'
  | '其他（定向媒体/区域）'
  | '央视'
  | 'OTT';

/** 普通城市的媒体类型 */
export const CITY_RESOURCE_TYPES: ResourceType[] = [
  '分众楼宇（商务+社区）', '户外LED', '地铁', '候车亭', '影院', '校园媒体', '机场', '高铁', '其他（定向媒体/区域）',
];

/** 全国分类的媒体类型 */
export const NATIONAL_RESOURCE_TYPES: ResourceType[] = ['央视', '影院', 'OTT'];

export const OTHER_RT: ResourceType = '其他（定向媒体/区域）';

export interface TimeSlot {
  startYear: number;
  startMonth: number;
  startDay: number;
  endYear: number;
  endMonth: number;
  endDay: number;
  marketingGoal: MarketingGoal;
  materialNames: string[];
}

/** 版本级投放周期（不需要 materialNames，关联由层级隐含） */
export interface VersionTimeSlot {
  startYear: number;
  startMonth: number;
  startDay: number;
  endYear: number;
  endMonth: number;
  endDay: number;
  marketingGoal: MarketingGoal;
}

export interface MediaUpload {
  name: string;
  type: 'image' | 'video';
  url: string;
}

export interface MaterialFormEntry {
  form: MaterialForm;
  versionCount: number;
  materialName: string;
  demoFiles: MediaUpload[];
  versions: CreativeVersion[];
}

export type BrandAppearance = '是' | '否-多商家集合' | '否-不会出现商家logo';

/** 每个创意版本的完整信息 */
export interface CreativeVersion {
  versionLabel: string;
  content: string;
  useVI: '是' | '否';
  brandAppearance: BrandAppearance;
  description?: string;
  benefits: BenefitEntry[];
  timeSlots: VersionTimeSlot[];
}

/** @deprecated 仅用于旧数据迁移兼容 */
export interface MaterialContentEntry {
  content: string;
  useVI: '是' | '否';
  brandAppearance: BrandAppearance;
  description?: string;
}

export interface BenefitEntry {
  benefit: string;
  validPeriod: string;
}

export type CityPriority = 'P0' | 'P1' | '';

export interface CustomCityEntry {
  province: string;
  city: string;
  priority: CityPriority;
  resourceTypes: ResourceType[];
  otherResourceDescription?: string;
  isNational?: boolean;
}

export interface CityDemand {
  city: string;
  priority: CityPriority;
  resourceTypes: ResourceType[];
  otherResourceDescription?: string;
}

export interface ProjectLink {
  label: string;
  url: string;
}

export interface DemandRecord {
  id: string;
  businessUnit: BusinessUnit;
  projectName: string;
  projectLinks?: ProjectLink[];
  materialForms: MaterialFormEntry[];
  timeSlots: TimeSlot[];
  customCities: CustomCityEntry[];
  cities: CityDemand[];
  createdAt: string;
  updatedAt: string;
  status: 'draft' | 'submitted' | 'modification_requested' | 'resource_confirmed';
  modificationCount: number;
  pm?: string;
  filler?: string;
}

export interface TaskAssignment {
  id: string;
  demandId: string;
  title: string;
  assignee: string;
  status: 'todo' | 'doing' | 'done';
  priority: 'high' | 'medium' | 'low';
  dueDate?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}
