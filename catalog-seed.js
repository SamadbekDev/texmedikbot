// Boshlang'ich kategoriyalar — faqat data/catalog.json birinchi marta yaratilganda ishlatiladi.
// Keyin kategoriyalar admin panelda boshqariladi, bu faylni o'zgartirish shart emas.
export const SEED_CATEGORIES = [
  {
    name: { uz: 'Jarrohlik asboblari', ru: 'Хирургические инструменты', en: 'Surgical instruments' },
    products: [574294, 574296, 575017, 575022, 575028, 575036, 575078, 575080, 575086, 575088, 575090, 575107, 575131, 575146, 575147, 578576],
  },
  {
    name: { uz: 'Sterilizatsiya va laboratoriya', ru: 'Стерилизация и лаборатория', en: 'Sterilization and laboratory' },
    products: [574210, 574211, 574214, 574215, 574237, 575251, 578611, 578613],
  },
  {
    name: { uz: 'Fizioterapiya va kosmetologiya', ru: 'Физиотерапия и косметология', en: 'Physiotherapy and cosmetology' },
    products: [575869, 576646, 576654, 576661, 576663, 576665],
  },
  {
    name: { uz: 'LOR asboblari', ru: 'ЛОР-инструменты', en: 'ENT instruments' },
    products: [575157, 578585, 578591, 578592, 578598, 578603, 581453, 629142],
  },
  {
    name: { uz: 'Ginekologiya', ru: 'Гинекология', en: 'Gynecology' },
    products: [578565, 578568, 578570],
  },
  {
    name: { uz: 'EKG elektrodlari', ru: 'Электроды для ЭКГ', en: 'ECG electrodes' },
    products: [629010, 629014, 629015],
  },
  {
    name: { uz: 'Bemor parvarishi va tez yordam', ru: 'Уход за больными и скорая помощь', en: 'Patient care and emergency' },
    products: [575188, 583133, 586890, 591364],
  },
];
export const SEED_OTHER = { uz: 'Boshqa mahsulotlar', ru: 'Другие товары', en: 'Other products' };
