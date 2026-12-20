import type { Category } from '../types/catalog';

export const CATEGORIES: Category[] = [
  {
    slug: 'radary',
    name: 'Радары для беспилотного и промышленного транспорта',
    shortName: 'Радары 24 / 77 ГГц',
    description:
      'Радарные датчики дальнего и ближнего действия Continental для беспилотных транспортных средств, спецтехники и систем предотвращения столкновений.',
    legacyIds: [1],
    icon: 'radar',
    highlightSpec: '24 / 77 ГГц · CAN',
    subcategories: [
      { slug: 'datchiki-radarov', name: 'Датчики радаров', legacyIds: [10] },
      { slug: 'aksessuary-radarov', name: 'Аксессуары и контроллеры', legacyIds: [11] },
    ],
  },
  {
    slug: 'elektroprivody',
    name: 'Оборудование и электроприводы 400 В',
    shortName: 'Электроприводы 400 В',
    description:
      'Высоковольтные инверторы, гибридные синхронные двигатели и интегрированные тяговые трансмиссии BRUSA для электротранспорта и спецтехники.',
    legacyIds: [2, 12],
    icon: 'zap',
    highlightSpec: 'до 300 кВт · 400 В',
    subcategories: [
      { slug: 'invertory-400v', name: 'Инверторы 400 В', legacyIds: [15] },
      { slug: 'dvigateli-400v', name: 'Двигатели 400 В', legacyIds: [16] },
      { slug: 'tyagovye-privody', name: 'Тяговые приводы (Drivetrain)', legacyIds: [17] },
    ],
  },
  {
    slug: 'navigaciya-i-ibi',
    name: 'Навигация (GPS/ГЛОНАСС) и ИБИ',
    shortName: 'GPS/ГЛОНАСС и ИБИ',
    description:
      'Приёмники спутниковой навигации Quectel и промышленные MEMS-блоки инерциальных измерений LORD для робототехники, БПЛА и телематики.',
    legacyIds: [38, 52],
    icon: 'compass',
    highlightSpec: 'до 210 каналов · IMU',
    subcategories: [
      { slug: 'gps-glonass', name: 'GPS и ГЛОНАСС приёмники', legacyIds: [38] },
      { slug: 'ibi-imu', name: 'Инерционные блоки измерения (ИБИ)', legacyIds: [52] },
    ],
  },
  {
    slug: 'passivnye-i-soediniteli',
    name: 'Пассивные компоненты и соединители',
    shortName: 'Пассивные и разъёмы',
    description:
      'Конденсаторы, резисторы, индуктивности, трансформаторы, ЭМС-фильтры, антенны, а также автомобильные и промышленные соединители ведущих производителей.',
    legacyIds: [46, 27],
    icon: 'layers',
    highlightSpec: 'Vishay · Murata · TE',
    subcategories: [
      { slug: 'kondensatory', name: 'Конденсаторы', legacyIds: [39] },
      { slug: 'rezistory', name: 'Резисторы', legacyIds: [45] },
      { slug: 'induktivnosti-i-drosseli', name: 'Индуктивности и дроссели', legacyIds: [43, 49] },
      { slug: 'transformatory', name: 'Трансформаторы', legacyIds: [36] },
      { slug: 'filtry', name: 'Фильтры ЭМС', legacyIds: [48] },
      { slug: 'antenny', name: 'Антенны', legacyIds: [50] },
      { slug: 'potenciometry', name: 'Потенциометры', legacyIds: [47] },
      {
        slug: 'soediniteli-i-razemy',
        name: 'Соединители и разъёмы',
        legacyIds: [27, 28, 31, 33, 44],
      },
    ],
  },
  {
    slug: 'poluprovodniki-i-pitanie',
    name: 'Полупроводники, питание и коммутация',
    shortName: 'Микросхемы и питание',
    description:
      'Интегральные схемы, ПЛИС, АЦП, диоды TVS, источники питания, коммутационные изделия, отладочные средства и прецизионные кварцевые генераторы.',
    legacyIds: [41, 30, 53, 42, 37, 34, 4],
    icon: 'cpu',
    highlightSpec: 'IC · FPGA · AC/DC',
    subcategories: [
      { slug: 'mikroshemy-ic', name: 'Интегральные схемы и ПЛИС', legacyIds: [41, 34] },
      { slug: 'diody-i-tiristory', name: 'Диоды и TVS-защита', legacyIds: [30] },
      { slug: 'istochniki-pitaniya', name: 'Источники питания и батареи', legacyIds: [53] },
      { slug: 'kommutaciya', name: 'Коммутационные изделия', legacyIds: [42] },
      { slug: 'otladochnye-sredstva', name: 'Средства разработки и отладки', legacyIds: [37] },
      { slug: 'generatory-i-rezonatory', name: 'Кварцевые генераторы (OCXO / TCXO)', legacyIds: [40] },
    ],
  },
  {
    slug: 'pribory-i-optika',
    name: 'Программаторы, приборы и промышленная оптика',
    shortName: 'Приборы и оптика',
    description:
      'Универсальные программаторы Sterh, паяльное оборудование ERSA, измерительные токовые клещи GFUVE и решения машинного зрения Lano Photonics.',
    legacyIds: [3],
    icon: 'microscope',
    highlightSpec: 'Sterh · ERSA · Lano',
    subcategories: [
      { slug: 'programmatory-i-payka', name: 'Программаторы и паяльные станции', legacyIds: [3] },
      { slug: 'mashinnoe-zrenie-i-optika', name: 'Машинное зрение и оптика', legacyIds: [] },
      { slug: 'izmeritelnye-pribory', name: 'Измерительные приборы', legacyIds: [] },
    ],
  },
];

export const LEGACY_CATEGORY_REDIRECTS: Record<string, string> = {
  '1': '/catalog/radary',
  '10': '/catalog/radary?sub=datchiki-radarov',
  '11': '/catalog/radary?sub=aksessuary-radarov',
  '2': '/catalog/elektroprivody',
  '12': '/catalog/elektroprivody',
  '13': '/catalog/elektroprivody',
  '14': '/catalog/elektroprivody',
  '15': '/catalog/elektroprivody?sub=invertory-400v',
  '16': '/catalog/elektroprivody?sub=dvigateli-400v',
  '17': '/catalog/elektroprivody?sub=tyagovye-privody',
  '3': '/catalog/pribory-i-optika',
  '4': '/catalog/passivnye-i-soediniteli',
  '27': '/catalog/passivnye-i-soediniteli?sub=soediniteli-i-razemy',
  '28': '/catalog/passivnye-i-soediniteli?sub=soediniteli-i-razemy',
  '30': '/catalog/poluprovodniki-i-pitanie?sub=diody-i-tiristory',
  '31': '/catalog/passivnye-i-soediniteli?sub=soediniteli-i-razemy',
  '33': '/catalog/passivnye-i-soediniteli?sub=soediniteli-i-razemy',
  '34': '/catalog/poluprovodniki-i-pitanie?sub=mikroshemy-ic',
  '36': '/catalog/passivnye-i-soediniteli?sub=transformatory',
  '37': '/catalog/poluprovodniki-i-pitanie?sub=otladochnye-sredstva',
  '38': '/catalog/navigaciya-i-ibi?sub=gps-glonass',
  '39': '/catalog/passivnye-i-soediniteli?sub=kondensatory',
  '40': '/catalog/poluprovodniki-i-pitanie?sub=generatory-i-rezonatory',
  '41': '/catalog/poluprovodniki-i-pitanie?sub=mikroshemy-ic',
  '42': '/catalog/poluprovodniki-i-pitanie?sub=kommutaciya',
  '43': '/catalog/passivnye-i-soediniteli?sub=induktivnosti-i-drosseli',
  '44': '/catalog/passivnye-i-soediniteli?sub=soediniteli-i-razemy',
  '45': '/catalog/passivnye-i-soediniteli?sub=rezistory',
  '46': '/catalog/passivnye-i-soediniteli',
  '47': '/catalog/passivnye-i-soediniteli?sub=potenciometry',
  '48': '/catalog/passivnye-i-soediniteli?sub=filtry',
  '49': '/catalog/passivnye-i-soediniteli?sub=induktivnosti-i-drosseli',
  '50': '/catalog/passivnye-i-soediniteli?sub=antenny',
  '52': '/catalog/navigaciya-i-ibi?sub=ibi-imu',
  '53': '/catalog/poluprovodniki-i-pitanie?sub=istochniki-pitaniya',
};

export function getCategoryBySlug(slug: string): Category | undefined {
  return CATEGORIES.find((cat) => cat.slug === slug);
}

export function getSubcategoryName(categorySlug: string, subcategorySlug: string): string {
  const cat = getCategoryBySlug(categorySlug);
  return cat?.subcategories.find((sub) => sub.slug === subcategorySlug)?.name ?? '';
}
