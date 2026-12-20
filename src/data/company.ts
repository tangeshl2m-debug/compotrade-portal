export interface PhoneEntry {
  label: string;
  display: string;
  href: string;
}

export interface CompanyBankDetails {
  bankName: string;
  settlementAccount: string;
  correspondentAccount: string;
  bik: string;
}

export interface CompanyConfig {
  legalName: string;
  shortName: string;
  brandEn: string;
  tagline: string;
  foundedYear: number;
  currentYear: number;
  inn: string;
  kpp: string;
  ogrn: string;
  okpo: string;
  city: string;
  addressShort: string;
  addressFull: string;
  workingHours: string;
  workingDaysOff: string;
  email: string;
  phones: PhoneEntry[];
  yandexMapUrl: string;
  bankUpdateRequired: boolean;
  bankDetails: CompanyBankDetails;
}

export const COMPANY: CompanyConfig = {
  legalName: 'ООО «КОМПОТРЕЙД»',
  shortName: 'Компотрейд',
  brandEn: 'COMPOTRADE',
  tagline: 'Поставка электронных компонентов и инженерных решений',
  foundedYear: 2005,
  currentYear: 2026,
  inn: '6671196874',
  kpp: '667101001',
  ogrn: '1069671052637',
  okpo: '96413089',
  city: 'Екатеринбург',
  addressShort: 'Екатеринбург, пр. Ленина, 24/8, офис 428',
  addressFull: 'г. Екатеринбург, пр. Ленина, 24/8, офис 428',
  workingHours: 'Пн–Пт: 10:00–19:00 (UTC+5)',
  workingDaysOff: 'Сб–Вс: выходной',
  email: 'info@compotrade.ru',
  phones: [
    {
      label: 'Отдел продаж',
      display: '+7 (343) 371-01-04',
      href: 'tel:+73433710104',
    },
    {
      label: 'Офис / Справочная',
      display: '+7 (343) 371-98-66',
      href: 'tel:+73433719866',
    },
  ],
  yandexMapUrl:
    'https://yandex.ru/map-widget/v1/?lang=ru_RU&scroll=false&source=constructor-api&um=constructor%3A160ad1a2b1773775862577e9f35e2a5376b61e0edfa70b33818689ac065562d0',
  /**
   * TODO: Перед публикацией на боевом домене укажите актуальные банковские реквизиты
   * (или введите их через админ-панель /admin) и переключите `bankUpdateRequired` в `false`.
   * Прежний банк (ПАО Банка «ФК Открытие») реорганизован и скрыт из публичного отображения.
   */
  bankUpdateRequired: true,
  bankDetails: {
    bankName: '',
    settlementAccount: '',
    correspondentAccount: '',
    bik: '',
  },
};
