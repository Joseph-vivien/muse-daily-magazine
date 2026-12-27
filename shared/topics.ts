import type { ThemeId } from './types.js';

/**
 * 主题知识图谱、跨领域桥接关系与六大杂志视觉主题元数据
 */

export const DEFAULT_SUBSCRIBED_TOPICS = ['科技', '设计', '阅读', '生活', '旅行'];

export const DISCOVERY_TOPICS = [
  '建筑',
  '科学与生态',
  '声音与影像',
  '人文艺术',
  '城市与公共空间',
  '商业与社会'
];

export const ALL_KNOWN_TOPICS = [...DEFAULT_SUBSCRIBED_TOPICS, ...DISCOVERY_TOPICS];

export interface CrossDomainBridgeDef {
  topics: [string, string];
  bridgeName: string;
  subtopics: string[];
  description: string;
}

/**
 * 预置跨领域知识关联图谱：
 * 例：用户同时偏好「科技」与「设计」时，自动强化「AI 创意工具」「数字产品设计」「计算排版」等交叉内容
 */
export const CROSS_DOMAIN_BRIDGES: CrossDomainBridgeDef[] = [
  {
    topics: ['科技', '设计'],
    bridgeName: 'AI 创意工具与数字产品设计',
    subtopics: ['AI创意工具', '数字产品设计', '计算排版', '触觉交互', '人机界面', '可变字体'],
    description: '连接前沿技术与设计美学，探索生成式工具、实体交互与未来界面。'
  },
  {
    topics: ['设计', '建筑'],
    bridgeName: '空间美学与可持续建造',
    subtopics: ['木构建筑', '建筑声学', '空间美学', '生物材料', '室内光影'],
    description: '从器物设计延伸到空间尺度、材料革新与低碳建造工艺。'
  },
  {
    topics: ['旅行', '设计'],
    bridgeName: '目的地美学与慢旅建筑',
    subtopics: ['艺术跳岛', '铁道美学', '旅宿设计', '地方风物', '美术馆建筑'],
    description: '以设计之眼观察旅途中的铁道车厢、海岛美术馆与在地工艺。'
  },
  {
    topics: ['阅读', '科技'],
    bridgeName: '数字出版与深度知识工具',
    subtopics: ['电子墨水', '数字出版', '个人知识图谱', '深度阅读体验', '独立杂志'],
    description: '探讨技术如何保护而非分散人类的深度阅读与思考注意力。'
  },
  {
    topics: ['阅读', '生活'],
    bridgeName: '书店社区与日常精神角落',
    subtopics: ['独立书店', '慢阅读', '社区文化', '纸质出版', '城市文化空间'],
    description: '观察实体书店与长文阅读如何在快节奏城市里重建社区连接。'
  },
  {
    topics: ['生活', '旅行'],
    bridgeName: '慢旅行与城市步行节律',
    subtopics: ['夜间卧铺列车', '15分钟城市', '口袋公园', '在地饮食', '精品咖啡'],
    description: '把旅行中的从容与好奇带回日常生活，重新发现身边的城市肌理。'
  },
  {
    topics: ['生活', '城市与公共空间'],
    bridgeName: '日常公共空间与身心健康',
    subtopics: ['城市声景', '口袋公园', '步行友好', '微气候调节'],
    description: '从公园、声景到街道尺度，关注环境细节对日常心境的滋养。'
  },
  {
    topics: ['科技', '科学与生态'],
    bridgeName: '地球感知与可持续科技',
    subtopics: ['深海光纤传感', '低碳材料', '海洋监测', '气候韧性'],
    description: '见证传感技术与生态科学的交汇，如何帮人类更温柔地理解地球。'
  },
  {
    topics: ['设计', '声音与影像'],
    bridgeName: '空间声景与感官体验设计',
    subtopics: ['建筑声学', '城市声景', '听觉设计', '音乐厅建筑'],
    description: '超越纯视觉的设计边界，探索声音、静谧与空间情绪的共鸣。'
  }
];

export interface ThemeMeta {
  id: ThemeId;
  number: string;
  name: string;
  englishName: string;
  tagline: string;
  editorialMood: string;
  description: string;
  typographyNote: string;
  palette: Array<{ name: string; hex: string }>;
  inspiration: string;
}

export const MAGAZINE_THEMES: ThemeMeta[] = [
  {
    id: 'vintage-editorial',
    number: '01',
    name: '复古高级杂志',
    englishName: 'Heritage Folio',
    tagline: '米白纸底、墨绿与铜金细线、精致衬线与大幅摄影',
    editorialMood: '典雅收藏 · 古典人文画报',
    description:
      '温润米白棉纸色配合深沉墨绿与细铜金分隔线，采用古典高对比衬线标题与克制的首字下沉，致敬经典纸本典藏季刊。',
    typographyNote: 'Cormorant Garamond + Noto Serif SC 衬线排印',
    palette: [
      { name: '温润米白', hex: '#F5F0E6' },
      { name: '深松墨绿', hex: '#16302B' },
      { name: '古铜金线', hex: '#B08448' },
      { name: '深炭墨', hex: '#23201C' }
    ],
    inspiration: 'Monocle Print / Classic European Quarterly'
  },
  {
    id: 'minimal-editorial',
    number: '02',
    name: '极简编辑风',
    englishName: 'Swiss Gallery',
    tagline: '纯粹黑白灰、充足呼吸留白、瑞士精密网格与现代无衬线',
    editorialMood: '策展克制 · 建筑画廊秩序',
    description:
      '剔除一切冗余装饰，以清晰 1px 网格线、大片留白与利落无衬线排印，让文字节奏与摄影构图成为唯一主角。',
    typographyNote: 'DM Sans + Noto Sans SC + JetBrains Mono 索引编号',
    palette: [
      { name: '画廊纯白', hex: '#FFFFFF' },
      { name: '雾灰底衬', hex: '#F4F4F2' },
      { name: '纯墨黑', hex: '#111111' },
      { name: '建筑中灰', hex: '#6E6E6A' }
    ],
    inspiration: 'Cereal Magazine / Swiss Typographic Grid'
  },
  {
    id: 'dark-gilded',
    number: '03',
    name: '深色鎏金',
    englishName: 'Nocturne Gilded',
    tagline: '深邃炭黑底色、香槟金微细点缀与电影感暗调影像',
    editorialMood: '静谧夜读 · 电影宽银幕典雅',
    description:
      '专为深夜沉思阅读打造的暗调质感。低炫光炭黑与丝绒石墨层次间穿插极细香槟金线条，赋予摄影作品电影胶片般的纵深感。',
    typographyNote: 'Playfair Display + Noto Serif SC 优雅暗底排印',
    palette: [
      { name: '电影炭黑', hex: '#0E0E11' },
      { name: '丝绒石墨', hex: '#17171B' },
      { name: '香槟鎏金', hex: '#D4AF6A' },
      { name: '象牙柔白', hex: '#EAE4D8' }
    ],
    inspiration: 'Evening Monograph / Cinema Art Book'
  },
  {
    id: 'soft-pastel-paper',
    number: '04',
    name: '柔和彩纸',
    englishName: 'Botanical Paper',
    tagline: '奶油纸底、浅杏粉与淡薰衣草紫，轻盈自然的日常诗意',
    editorialMood: '轻盈温润 · 独立生活纸刊',
    description:
      '以奶油色美术纸为基底，点缀极低饱和度的浅杏粉、淡紫与鼠尾草色块标注，带来如春日独立生活杂志般松弛舒展的阅读心境。',
    typographyNote: 'Newsreader + Noto Serif SC 温润人文排印',
    palette: [
      { name: '奶油美术纸', hex: '#FBF7F0' },
      { name: '浅杏粉', hex: '#F2DDD3' },
      { name: '淡薰衣草', hex: '#E6E0F0' },
      { name: '柔炭棕', hex: '#2F2926' }
    ],
    inspiration: 'Kinfolk / Independent Tokyo Lifestyle Zine'
  },
  {
    id: 'modern-broadsheet',
    number: '05',
    name: '现代报刊',
    englishName: 'Metropolitan Broadsheet',
    tagline: '经典黑白报业骨架、克制新闻编辑红点缀与权威多栏版式',
    editorialMood: '深度新闻 · 现代编辑部大报',
    description:
      '经典双黑报头线、清晰的纵栏分隔与凝练的新闻编辑红眉标，突出事实、时间线与多方观点的专业新闻公信力。',
    typographyNote: 'Playfair Display Bold + Noto Serif SC 新闻大标题',
    palette: [
      { name: '报刊象牙白', hex: '#FAF9F6' },
      { name: '纯黑油墨', hex: '#0A0A0A' },
      { name: '编辑部红', hex: '#C41E1E' },
      { name: '铅灰附注', hex: '#525252' }
    ],
    inspiration: 'The New Yorker / FT Weekend / Economist'
  },
  {
    id: 'travel-journal',
    number: '06',
    name: '旅行手账',
    englishName: 'Field Dispatch',
    tagline: '手账棉纸纹理、胶片相纸白边、邮戳靛蓝与打字机笔记细节',
    editorialMood: '旅途见闻 · 私人田野手账',
    description:
      '微微泛暖的复古棉纸与手账细线，搭配胶片照片式白边框、邮戳日期印章与打字机标注字体，像每天寄到桌前的一册跨国见闻手札。',
    typographyNote: 'Courier Prime + Noto Serif SC 手账编排',
    palette: [
      { name: '手账米黄', hex: '#F4ECD8' },
      { name: '牛皮纸暖棕', hex: '#E7DAC0' },
      { name: '邮戳靛蓝', hex: '#2B4C6F' },
      { name: '火漆砖红', hex: '#A63D2F' }
    ],
    inspiration: 'Traveler’s Notebook / Analog Field Journal'
  }
];

export const THEME_MAP: Record<ThemeId, ThemeMeta> = Object.fromEntries(
  MAGAZINE_THEMES.map((t) => [t.id, t])
) as Record<ThemeId, ThemeMeta>;
