// Bot va server matnlari — kalit: [o'zbekcha, ruscha, inglizcha]
// Funksiyalarga uzatiladigan matnlar chaqiruvchida HTML uchun ekranlangan bo'lishi kerak.

export const LANGS = ['uz', 'ru', 'en'];
export const LANG_NAMES = { uz: "🇺🇿 O'zbekcha", ru: '🇷🇺 Русский', en: '🇬🇧 English' };
export const LOCALES = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-GB' };

export const isLang = (l) => LANGS.includes(l);
/** Telegram language_code → bizdagi til (mos kelmasa — null) */
export const fromCode = (code) => {
  const l = String(code || '').slice(0, 2).toLowerCase();
  return isLang(l) ? l : null;
};

const TEXT = {
  currency: ["so'm", 'сум', 'UZS'],

  // Admin uchun holat nomlari
  'admin.new': ['⏳ Kutilmoqda (yangi)', '⏳ Ожидает (новый)', '⏳ Pending (new)'],
  'admin.accepted': ["📦 Yig'ilmoqda", '📦 Собирается', '📦 Being packed'],
  'admin.delivering': ['🚚 Yetkazilmoqda', '🚚 В пути', '🚚 On the way'],
  'admin.done': [
    "📍 Yetkazildi (mijoz tasdig'i kutilmoqda)",
    '📍 Доставлен (ждём подтверждения клиента)',
    '📍 Delivered (waiting for the customer to confirm)',
  ],
  'admin.received': ['📬 Mijoz qabul qildi', '📬 Получен клиентом', '📬 Received by the customer'],
  'admin.canceled': ['❌ Bekor qilindi', '❌ Отменён', '❌ Canceled'],

  // Mijozga ko'rinadigan holat nomlari
  'st.new': ['⏳ Kutilmoqda', '⏳ Ожидает', '⏳ Pending'],
  'st.accepted': ["📦 Yig'ilmoqda", '📦 Собирается', '📦 Being packed'],
  'st.delivering': ['🚚 Yetkazilmoqda', '🚚 В пути', '🚚 On the way'],
  'st.done': ['📍 Yetkazildi', '📍 Доставлен', '📍 Delivered'],
  'st.received': ['✅ Qabul qilindi', '✅ Получен', '✅ Received'],
  'st.canceled': ['❌ Bekor qilindi', '❌ Отменён', '❌ Canceled'],

  // Mijozga boradigan bildirishnomalar
  'push.accepted': [
    "📦 Buyurtmangiz tasdiqlandi va <b>yig'ilmoqda</b>.",
    '📦 Ваш заказ подтверждён и <b>собирается</b>.',
    '📦 Your order is confirmed and <b>being packed</b>.',
  ],
  'push.delivering': [
    "🚚 Buyurtmangiz <b>yetkazilmoqda</b>! Kuryer yo'lda.",
    '🚚 Ваш заказ <b>в пути</b>! Курьер уже едет.',
    '🚚 Your order is <b>on the way</b>! The courier has left.',
  ],
  'push.done': [
    '📍 Buyurtmangiz manzilga yetkazildi. Iltimos, olganingizni tasdiqlang.',
    '📍 Ваш заказ доставлен по адресу. Пожалуйста, подтвердите получение.',
    '📍 Your order has arrived at your address. Please confirm that you received it.',
  ],
  'push.canceled': [
    "❌ Buyurtmangiz bekor qilindi. Savollar bo'lsa, biz bilan bog'laning.",
    '❌ Ваш заказ отменён. Если есть вопросы, свяжитесь с нами.',
    '❌ Your order was canceled. Contact us if you have any questions.',
  ],
  'push.received': [
    '📬 Buyurtmani olganingiz tasdiqlandi. Xaridingiz uchun rahmat! 💚',
    '📬 Получение заказа подтверждено. Спасибо за покупку! 💚',
    '📬 Receipt confirmed. Thank you for your purchase! 💚',
  ],

  // Chek bosqichlari (mini app bilan bir xil)
  'step.0': ['Buyurtma qabul qilindi', 'Заказ принят', 'Order placed'],
  'step.1': ['Kutilmoqda', 'Ожидает', 'Pending'],
  'step.2': ["Yig'ilmoqda", 'Собирается', 'Being packed'],
  'step.3': ['Yetkazilmoqda', 'В пути', 'On the way'],
  'step.4': ['Qabul qilindi', 'Получен', 'Received'],
  now: ['hozir', 'сейчас', 'now'],
  orderCanceled: ['❌ Buyurtma bekor qilindi', '❌ Заказ отменён', '❌ Order canceled'],

  // Buyurtma matni
  order: [(id) => `Buyurtma №${id}`, (id) => `Заказ №${id}`, (id) => `Order #${id}`],
  newOrder: [(id) => `Yangi buyurtma №${id}`, (id) => `Новый заказ №${id}`, (id) => `New order #${id}`],
  status: ['Holati', 'Статус', 'Status'],
  total: ['Umumiy summa', 'Итого', 'Total'],
  payment: ["To'lov turi", 'Способ оплаты', 'Payment'],
  card: ['Karta', 'Карта', 'Card'],
  cash: ['Naqd', 'Наличные', 'Cash'],
  address: ['Manzil', 'Адрес', 'Address'],
  entrance: [(v) => `podyezd ${v}`, (v) => `подъезд ${v}`, (v) => `entrance ${v}`],
  floor: [(v) => `${v}-qavat`, (v) => `этаж ${v}`, (v) => `floor ${v}`],
  apt: [(v) => `kv./ofis ${v}`, (v) => `кв./офис ${v}`, (v) => `apt/office ${v}`],
  comment: ['Kuryerga izoh', 'Комментарий курьеру', 'Note for the courier'],
  recipient: ['Qabul qiluvchi', 'Получатель', 'Recipient'],
  phone: ['Telefon', 'Телефон', 'Phone'],
  customer: ['Mijoz', 'Клиент', 'Customer'],
  customerLang: ['Mijoz tili', 'Язык клиента', 'Customer language'],
  profile: ['profil', 'профиль', 'profile'],
  orderPlaced: [
    (phone) => `✅ <b>Buyurtmangiz qabul qilindi!</b>\nTez orada operatorimiz ${phone} raqamiga qo'ng'iroq qiladi.`,
    (phone) => `✅ <b>Ваш заказ принят!</b>\nСкоро оператор позвонит вам по номеру ${phone}.`,
    (phone) => `✅ <b>Your order is in!</b>\nOur operator will call you at ${phone} soon.`,
  ],
  tapWhenReceived: [
    'Buyurtmani olganingizda «✅ Buyurtmani oldim» tugmasini bosing 👇',
    'Когда получите заказ, нажмите «✅ Заказ получен» 👇',
    'When you have your order, tap “✅ I got my order” 👇',
  ],

  receiptCaption: [(id) => `🧾 Buyurtma №${id} cheki`, (id) => `🧾 Чек заказа №${id}`, (id) => `🧾 Receipt for order #${id}`],
  receiptFile: ['Chek', 'Chek', 'Receipt'],
  receiptNoChat: [
    'Chekni yuborib bo\'lmadi: botga /start yozing va qayta urinib ko\'ring.',
    'Не удалось отправить чек: напишите боту /start и попробуйте ещё раз.',
    "Couldn't send the receipt: send /start to the bot and try again.",
  ],
  receiptFailed: [
    "Chekni yuborib bo'lmadi. Birozdan keyin qayta urinib ko'ring.",
    'Не удалось отправить чек. Попробуйте чуть позже.',
    "Couldn't send the receipt. Please try again a little later.",
  ],

  // Tugmalar
  'btn.accept': ['✅ Qabul qilish', '✅ Принять', '✅ Accept'],
  'btn.delivering': ["🚚 Yo'lda", '🚚 В пути', '🚚 On the way'],
  'btn.done': ['📦 Yetkazildi', '📦 Доставлен', '📦 Delivered'],
  'btn.cancel': ['❌ Bekor qilish', '❌ Отменить', '❌ Cancel'],
  'btn.received': ['✅ Buyurtmani oldim', '✅ Заказ получен', '✅ I got my order'],
  'btn.notReceived': ['❗ Buyurtmani olmadim', '❗ Заказ не получен', "❗ I didn't get my order"],
  'btn.view': ["🧾 Buyurtmani ko'rish", '🧾 Посмотреть заказ', '🧾 View order'],
  'btn.shop': ["🛍 Do'konni ochish", '🛍 Открыть магазин', '🛍 Open the store'],
  'btn.orders': ['📦 Buyurtmalarim', '📦 Мои заказы', '📦 My orders'],
  'btn.contact': ["📞 Bog'lanish", '📞 Контакты', '📞 Contact us'],
  'btn.lang': ['🌐 Til', '🌐 Язык', '🌐 Language'],

  // Admin xabarlari
  'admin.problem': [
    (at) => `❗ <b>Mijoz buyurtmani olmaganini bildirdi</b> (${at})`,
    (at) => `❗ <b>Клиент сообщил, что не получил заказ</b> (${at})`,
    (at) => `❗ <b>The customer says the order did not arrive</b> (${at})`,
  ],
  'admin.confirmed': [
    (at) => `📬 <b>Mijoz buyurtmani olganini tasdiqladi</b> (${at})`,
    (at) => `📬 <b>Клиент подтвердил получение заказа</b> (${at})`,
    (at) => `📬 <b>The customer confirmed receipt</b> (${at})`,
  ],
  'admin.confirmedPush': [
    (id) => `📬 <b>Buyurtma №${id}</b> — mijoz buyurtmani olganini tasdiqladi.`,
    (id) => `📬 <b>Заказ №${id}</b> — клиент подтвердил получение.`,
    (id) => `📬 <b>Order #${id}</b> — the customer confirmed receipt.`,
  ],
  'admin.problemPush': [
    (id) => `❗ <b>Buyurtma №${id}</b> — mijoz buyurtmani <b>olmaganini</b> bildirdi!`,
    (id) => `❗ <b>Заказ №${id}</b> — клиент сообщил, что <b>не получил</b> заказ!`,
    (id) => `❗ <b>Order #${id}</b> — the customer says the order <b>did not arrive</b>!`,
  ],

  // Brauzerdan (Telegramsiz) berilgan buyurtma
  'admin.web': [
    "🌐 <b>Brauzerdan</b> — qo'ng'iroq qilib tasdiqlang",
    '🌐 <b>Из браузера</b>: подтвердите заказ звонком',
    '🌐 <b>From the browser</b>: call to confirm the order',
  ],
  orderLinked: [
    (id) => `🔗 <b>Buyurtma №${id}</b> Telegram'ga ulandi. Holati o'zgarsa, shu yerga xabar keladi.`,
    (id) => `🔗 <b>Заказ №${id}</b> привязан к Telegram. Об изменении статуса сообщим здесь.`,
    (id) => `🔗 <b>Order #${id}</b> is linked to Telegram. Status updates will arrive here.`,
  ],
  orderLimit: [
    "Buyurtmalar ko'p bo'ldi. Birozdan keyin urinib ko'ring yoki bizga qo'ng'iroq qiling.",
    'Слишком много заказов подряд. Попробуйте позже или позвоните нам.',
    'Too many orders in a row. Try again later or call us.',
  ],

  // Bot suhbati
  greeting: [
    (name, shop) =>
      `Assalomu alaykum${name ? ', ' + name : ''}! 👋\n\n<b>${shop}</b> — tibbiy asbob-uskunalar va mahsulotlar do'koni.\n\n🛍 Mahsulotlarni tanlang, savatga qo'shing va buyurtma bering — biz manzilingizga yetkazib beramiz.`,
    (name, shop) =>
      `Здравствуйте${name ? ', ' + name : ''}! 👋\n\n<b>${shop}</b> — магазин медицинского оборудования и товаров.\n\n🛍 Выберите товары, добавьте их в корзину и оформите заказ — мы доставим по вашему адресу.`,
    (name, shop) =>
      `Hello${name ? ', ' + name : ''}! 👋\n\n<b>${shop}</b> is a store for medical equipment and supplies.\n\n🛍 Choose products, add them to your cart and place an order — we'll deliver to your address.`,
  ],
  tapToOpen: ["Do'konni ochish uchun tugmani bosing 👇", 'Нажмите кнопку, чтобы открыть магазин 👇', 'Tap the button to open the store 👇'],
  shopOpen: ["Marhamat, do'kon ochiq 👇", 'Пожалуйста, магазин открыт 👇', 'Here you go, the store is open 👇'],
  site: [
    (url) => `🌐 Do'kon sayti (brauzerda ham ochiladi):\n${url}\n\n<i>Tunnel qayta ochilsa manzil o'zgaradi — joriy havolani shu buyruq bilan olasiz.</i>`,
    (url) => `🌐 Сайт магазина (открывается и в браузере):\n${url}\n\n<i>После перезапуска туннеля адрес меняется — текущую ссылку даёт эта команда.</i>`,
    (url) => `🌐 Store website (also opens in a browser):\n${url}\n\n<i>The address changes when the tunnel restarts. Use this command to get the current link.</i>`,
  ],
  myid: [
    (id) => `Chat ID: <code>${id}</code>\n\nBuni .env faylidagi ADMIN_CHAT_ID ga yozing.`,
    (id) => `Chat ID: <code>${id}</code>\n\nУкажите его в ADMIN_CHAT_ID в файле .env.`,
    (id) => `Chat ID: <code>${id}</code>\n\nPut it in ADMIN_CHAT_ID in the .env file.`,
  ],
  lastOrders: ['Oxirgi buyurtmalaringiz:', 'Ваши последние заказы:', 'Your recent orders:'],
  nKinds: [(n) => `${n} xil mahsulot`, (n) => `Позиций: ${n}`, (n) => `Products: ${n}`],
  noOrders: [
    "Sizda hali buyurtmalar yo'q. «🛍 Do'konni ochish» tugmasini bosing.",
    'У вас пока нет заказов. Нажмите «🛍 Открыть магазин».',
    'You have no orders yet. Tap “🛍 Open the store”.',
  ],
  fallback: [
    "Buyurtma berish uchun «🛍 Do'konni ochish» tugmasini bosing 👇",
    'Чтобы сделать заказ, нажмите «🛍 Открыть магазин» 👇',
    'To place an order, tap “🛍 Open the store” 👇',
  ],
  langSaved: ["✅ Til o'zbekchaga o'zgartirildi", '✅ Выбран русский язык', '✅ Language set to English'],
  orderFailed: [
    (e) => `⚠️ Buyurtmani qabul qilib bo'lmadi: ${e}`,
    (e) => `⚠️ Не удалось принять заказ: ${e}`,
    (e) => `⚠️ Couldn't place the order: ${e}`,
  ],
  problemSent: [
    "❗ Xabaringiz operatorga yuborildi, tez orada siz bilan bog'lanamiz.",
    '❗ Мы передали ваше сообщение оператору и скоро свяжемся с вами.',
    '❗ Your message was sent to our operator. We will contact you soon.',
  ],
  tapWhenArrives: [
    'Buyurtmani olganingizda tugmani bosing 👇',
    'Когда получите заказ, нажмите кнопку 👇',
    'Tap the button when you get your order 👇',
  ],

  // Tugma bosilgandagi qisqa javoblar va xatolar
  notFound: ['Buyurtma topilmadi', 'Заказ не найден', 'Order not found'],
  noAccess: ["Ruxsat yo'q", 'Нет доступа', 'Access denied'],
  closed: [(s) => `Buyurtma yopilgan: ${s}`, (s) => `Заказ закрыт: ${s}`, (s) => `Order is closed: ${s}`],
  sameStatus: ['Holat allaqachon shunday', 'Этот статус уже установлен', 'The order already has this status'],
  alreadyConfirmed: ['Allaqachon tasdiqlangan', 'Уже подтверждено', 'Already confirmed'],
  isCanceled: ['Buyurtma bekor qilingan', 'Заказ отменён', 'The order was canceled'],
  notShipped: ["Buyurtma hali yo'lga chiqmagan", 'Заказ ещё не отправлен', 'The order has not been sent out yet'],
  notShippedOrClosed: [
    "Buyurtma hali yo'lga chiqmagan yoki yopilgan",
    'Заказ ещё не отправлен или уже закрыт',
    'The order has not been sent out yet or is already closed',
  ],
  thanksConfirmed: ['Rahmat! Tasdiqlandi ✅', 'Спасибо! Подтверждено ✅', 'Thank you! Confirmed ✅'],
  operatorTold: ['Operatorga xabar berildi', 'Оператор уведомлён', 'The operator has been notified'],
  cartEmpty: [
    "Savat bo'sh yoki mahsulotlar topilmadi",
    'Корзина пуста или товары не найдены',
    'The cart is empty or the products were not found',
  ],
  addressRequired: ['Manzilni kiriting', 'Укажите адрес', 'Enter an address'],
  phoneInvalid: ["Telefon raqami noto'g'ri", 'Неверный номер телефона', 'The phone number is not valid'],
  openInTelegram: [
    "Iltimos, do'konni Telegram bot orqali oching.",
    'Пожалуйста, откройте магазин через Telegram-бота.',
    'Please open the store from the Telegram bot.',
  ],
  serverError: ['Server xatosi', 'Ошибка сервера', 'Server error'],

  pricesChanged: [
    "Narxlar yoki mahsulotlar yangilandi. Savatni tekshirib, qaytadan tasdiqlang.",
    'Цены или наличие товаров изменились. Проверьте корзину и подтвердите заказ ещё раз.',
    'Prices or products have changed. Please check your cart and confirm again.',
  ],

  // Admin panel
  'btn.admin': ['⚙️ Admin panel', '⚙️ Админ-панель', '⚙️ Admin panel'],
  'btn.adminBrowser': ['💻 Brauzerda ochish', '💻 Открыть в браузере', '💻 Open in browser'],
  adminCode: [
    (c) => `💻 Kompyuter yoki noutbukdan kirish kodi: ${c}\nKod 5 daqiqa amal qiladi va bir marta ishlaydi. Uni hech kimga bermang.`,
    (c) => `💻 Код для входа с компьютера: ${c}\nДействует 5 минут, только один раз. Никому его не передавайте.`,
    (c) => `💻 Code to sign in on a computer: ${c}\nValid for 5 minutes, works once. Do not share it with anyone.`,
  ],
  'adm.loginAgain': ['Qaytadan kiring', 'Войдите заново', 'Please sign in again'],
  'adm.codeWrong': [
    "Kod noto'g'ri yoki eskirgan. Botga /admin yozib yangisini oling.",
    'Код неверный или устарел. Получите новый: напишите боту /admin.',
    'The code is wrong or expired. Send /admin to the bot for a new one.',
  ],
  'adm.codeLimit': [
    "Urinishlar ko'p bo'ldi. 10 daqiqadan keyin qayta urinib ko'ring.",
    'Слишком много попыток. Попробуйте через 10 минут.',
    'Too many attempts. Try again in 10 minutes.',
  ],
  adminOpen: ['Mahsulotlar, narxlar va hisob-kitob 👇', 'Товары, цены и отчёты 👇', 'Products, prices and reports 👇'],
  adminPrivate: [
    'Admin panelni ochish uchun botga shaxsiy chatda /admin yozing.',
    'Чтобы открыть админ-панель, напишите боту /admin в личном чате.',
    'To open the admin panel, send /admin to the bot in a private chat.',
  ],
  adminAdded: [
    (shop) => `✅ Siz <b>${shop}</b> do'koniga admin qilib tayinlandingiz.\n\nYangi buyurtmalar shu chatga keladi. Panelni /admin buyrug'i bilan ochasiz 👇`,
    (shop) => `✅ Вас назначили администратором магазина <b>${shop}</b>.\n\nНовые заказы будут приходить в этот чат. Панель открывается командой /admin 👇`,
    (shop) => `✅ You are now an administrator of <b>${shop}</b>.\n\nNew orders will arrive in this chat. Open the panel with /admin 👇`,
  ],
  'adm.adminNotFound': [
    "Foydalanuvchi topilmadi. U avval botni ochib /start bosishi kerak, keyin qayta urinib ko'ring.",
    'Пользователь не найден. Сначала он должен открыть бота и нажать /start, затем попробуйте снова.',
    'User not found. They need to open the bot and press /start first, then try again.',
  ],
  'adm.adminExists': ['Bu odam allaqachon admin', 'Этот человек уже администратор', 'This person is already an administrator'],
  'adm.adminOwner': ["Asosiy adminni o'chirib bo'lmaydi", 'Главного администратора удалить нельзя', 'The main administrator cannot be removed'],
  'adm.adminSelf': ["O'zingizni o'chira olmaysiz", 'Нельзя удалить самого себя', 'You cannot remove yourself'],
  'adm.productNotFound': ['Mahsulot topilmadi', 'Товар не найден', 'Product not found'],
  'adm.nameRequired': ["Mahsulot nomini o'zbekcha yozing", 'Укажите название товара на узбекском', 'Enter the product name in Uzbek'],
  'adm.priceInvalid': ["Sotiladigan narx noto'g'ri", 'Неверная цена продажи', 'The selling price is not valid'],
  'adm.costInvalid': ["Tan narx noto'g'ri", 'Неверная себестоимость', 'The cost price is not valid'],
  'adm.categoryRequired': ['Kategoriyani tanlang', 'Выберите категорию', 'Choose a category'],
  'adm.categoryNameRequired': ["Kategoriya nomini o'zbekcha yozing", 'Укажите название категории на узбекском', 'Enter the category name in Uzbek'],
  'adm.categoryExists': ['Bunday kategoriya bor', 'Такая категория уже есть', 'This category already exists'],
  'adm.categoryNotFound': ['Kategoriya topilmadi', 'Категория не найдена', 'Category not found'],
  'adm.categoryNotEmpty': [
    (n) => `Bu kategoriyada ${n} ta mahsulot bor. Avval ularni boshqa kategoriyaga o'tkazing.`,
    (n) => `В этой категории товаров: ${n}. Сначала перенесите их в другую.`,
    (n) => `This category has ${n} product(s). Move them to another category first.`,
  ],
  'adm.storyTooBig': [(n) => `Video ${n} MB dan katta bo'lmasin`, (n) => `Видео должно быть не больше ${n} МБ`, (n) => `The video must be under ${n} MB`],
  'adm.storyLimit': [(n) => `Bir vaqtda ${n} tagacha storis bo'ladi. Avval bittasini o'chiring.`, (n) => `Одновременно может быть до ${n} сторис. Сначала удалите одну.`, (n) => `Up to ${n} stories at a time. Delete one first.`],
  'adm.storyFormat': ["Video ochilmadi. MP4 (H.264) formatdagi video tanlang.", 'Не удалось прочитать видео. Выберите видео в формате MP4 (H.264).', "Couldn't read the video. Choose an MP4 (H.264) video."],
  'adm.storyHevc': [
    "Bu video HEVC (H.265) formatida, ko'p telefonlarda ochilmaydi. iPhone'da: Sozlamalar → Kamera → Formatlar → «Eng mos» ni tanlab, qayta suratga oling yoki videoni MP4 (H.264) ga o'tkazing.",
    'Это видео в формате HEVC (H.265), на многих телефонах оно не откроется. На iPhone: Настройки → Камера → Форматы → «Наиболее совместимые», затем снимите заново, или переведите видео в MP4 (H.264).',
    'This video is HEVC (H.265) and will not play on many phones. On iPhone: Settings → Camera → Formats → Most Compatible, then record again, or convert the video to MP4 (H.264).',
  ],
  'adm.storyRetry': ['Yuklash vaqti tugadi. Videoni qayta tanlang.', 'Время загрузки истекло. Выберите видео ещё раз.', 'The upload expired. Choose the video again.'],
  'adm.shopPhone': ["Telefon raqamini to'g'ri yozing (1 tadan 5 tagacha)", 'Проверьте номера телефонов (от 1 до 5)', 'Check the phone numbers (1 to 5)'],
  'adm.shopAddress': ["Manzilni o'zbekcha yozing", 'Укажите адрес на узбекском', 'Enter the address in Uzbek'],
  'adm.shopHours': ["Ish vaqtini tekshiring: yopilish ochilishdan keyin bo'lishi kerak", 'Проверьте время работы: закрытие должно быть позже открытия', 'Check the hours: closing must be later than opening'],
  'adm.imageInvalid': ["Rasm yaroqsiz (JPG, PNG yoki WebP bo'lsin)", 'Неподходящее изображение (нужен JPG, PNG или WebP)', 'The image is not valid (use JPG, PNG or WebP)'],

  // Buyruqlar ro'yxati
  'cmd.admin': ['Admin panel', 'Админ-панель', 'Admin panel'],
  'cmd.hisobot': ['Hisobot va mahsulotlar (PDF)', 'Отчёт и товары (PDF)', 'Report and products (PDF)'],
  'report.stats': [
    (sales, profit) => `📊 Hisobot\nBugungi savdo: ${sales}\nBugungi foyda: ${profit}`,
    (sales, profit) => `📊 Отчёт\nВыручка за сегодня: ${sales}\nПрибыль за сегодня: ${profit}`,
    (sales, profit) => `📊 Report\nSales today: ${sales}\nProfit today: ${profit}`,
  ],
  'report.products': [(n) => `📦 Mahsulotlar: ${n} ta`, (n) => `📦 Товары: ${n}`, (n) => `📦 Products: ${n}`],
  'report.backup': [
    (part) => `🗄 Zaxira nusxa${part}\nBaza va rasmlar. Ichida mijozlar ma'lumoti bor, hech kimga yubormang.`,
    (part) => `🗄 Резервная копия${part}\nБаза и изображения. Внутри данные клиентов, никому не пересылайте.`,
    (part) => `🗄 Backup${part}\nDatabase and images. Contains customer data, do not forward it.`,
  ],
  'call.title': ["Mijoz qo'ng'iroq so'radi", 'Клиент просит перезвонить', 'Customer requested a call'],
  'call.badPhone': ["To'g'ri telefon raqamini kiriting", 'Введите правильный номер телефона', 'Enter a valid phone number'],
  'call.limit': ["So'rovlar ko'p bo'ldi. Birozdan keyin urinib ko'ring yoki o'zingiz qo'ng'iroq qiling.", 'Слишком много заявок. Попробуйте позже или позвоните нам.', 'Too many requests. Try again later or call us.'],
  'call.failed': ["So'rov yuborilmadi. Iltimos, o'zingiz qo'ng'iroq qiling.", 'Не удалось отправить заявку. Пожалуйста, позвоните нам.', "Couldn't send the request. Please call us."],
  'cmd.start': ["Bosh menyu / do'konni ochish", 'Главное меню / открыть магазин', 'Main menu / open the store'],
  'cmd.orders': ['Mening buyurtmalarim', 'Мои заказы', 'My orders'],
  'cmd.contact': ["Bog'lanish", 'Контакты', 'Contact us'],
  'cmd.lang': ["Tilni o'zgartirish", 'Сменить язык', 'Change language'],
};

export function t(lang, key, ...args) {
  const v = TEXT[key]?.[Math.max(0, LANGS.indexOf(lang))];
  if (v === undefined) return key;
  return typeof v === 'function' ? v(...args) : v;
}

/** Matn istalgan tildagi shu tugmaga mos keladimi (eski klaviatura boshqa tilda qolgan bo'lishi mumkin) */
export const isButton = (text, key) => TEXT[key].includes(text);
