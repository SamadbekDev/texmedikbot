# TexMedik — Telegram bot + Mini App (React + Vite)

Tibbiy mahsulotlarni sotish va yetkazib berish uchun Telegram mini app.
Mahsulotlar, narxlar va rasmlar https://texmedik.gl.uz/uz/ saytidan olingan (48 ta mahsulot).

## Bo'limlar
- **Bosh menyu** — kategoriyalarga bo'lingan mahsulotlar (har birining nomi bilan), qidiruv, kategoriyalar, saralash, ♡ sevimlilarga qo'shish, savatga qo'shish (− / + son).
  Rasm yoki nomini bossangiz — rasmlar galereyasi va tavsifi bilan oyna ochiladi.
- **Sevimlilar** — saqlangan mahsulotlar, o'chirish / hammasini o'chirish, shu yerdan savatga qo'shish.
- **Savat** — mahsulotlar soni bilan, har biri va umumiy summa, «Buyurtma berish» tugmasi.
- **To'lov** — manzil, podyezd, qavat, kvartira/ofis, kuryerga izoh, joylashuv (ixtiyoriy),
  qabul qiluvchi raqami (yoki «Telegram raqamimni qo'yish»), to'lov turi: Karta / Naqd, umumiy summa.

Buyurtma admin chatiga keladi, admin tugmalar orqali holatini o'zgartiradi
(✅ Qabul qilindi · 🚚 Yo'lda · 📦 Yetkazildi · ❌ Bekor) — mijozga avtomatik xabar boradi.

## Admin panel
Botda `/admin` yozing yoki mini app bosh sahifasida yuqoridagi 📊 tugmani bosing. Faqat `ADMIN_CHAT_ID` dagi
foydalanuvchilarga (guruh yozilgan bo'lsa — uning administratorlariga) va panelda qo'shilgan adminlarga ochiladi, tekshiruv serverda.

Kompyuterdan: brauzerda `<do'kon manzili>/?page=admin` ni oching va bot `/admin` ga javoban yuborgan 8 xonali kodni kiriting
(yoki bot xabaridagi «💻 Brauzerda ochish» tugmasini bosing). Kod 5 daqiqa, bir martalik; kirish 30 kun saqlanadi (`browser-login.js`, bazada `sessions` jadvali).

- **Hisob-kitob** — bugun / 7 kun / 30 kun / yil / hammasi: savdo, tan narx, foyda, zarar, grafik va eng ko'p sotilgan mahsulotlar.
  Savdoga «Yetkazildi» va «Mijoz qabul qildi» holatidagi buyurtmalar kiradi.
- **Mahsulotlar** — qo'shish, tahrirlash, o'chirish, yashirish; nomi, rasmlari, kategoriyasi, **tan narxi** va **sotiladigan narxi**.
- **Kategoriyalar** — qo'shish, nomini o'zgartirish, tartibini surish, o'chirish.
- **Storislar** — MP4 video (H.264, 90 MB gacha) yuklash. Bosh sahifada qidiruv tepasida dumaloq bo'lib chiqadi, bosilsa to'liq ekranda ochiladi,
  24 soatdan keyin fayli bilan birga o'zi o'chadi (`stories.js`, fayllar `data/stories/` da, zaxiraga kirmaydi).
- **Do'kon** — telefon raqamlari, manzil (uch tilda), xaritadagi joy va ish vaqti. Ilovada, bot xabarida va PDF chekda birdek o'zgaradi (`shop.js`).
  Paneldan saqlangach `.env` dagi `SHOP_PHONES`, `SHOP_ADDRESS*` va `SHOP_HOURS` ishlatilmaydi — ular faqat boshlang'ich qiymat.
- **Adminlar** — username yoki ID bo'yicha yangi admin qo'shish va o'chirish (bazada `admins` jadvali). Yangi admin avval botda /start bosishi kerak.
  `ADMIN_CHAT_ID` dagi asosiy adminlarni paneldan o'chirib bo'lmaydi.

Har bir buyurtmada sotilgan paytdagi tan narx saqlanadi — keyin narx o'zgarsa ham eski foyda o'zgarmaydi.
Tan narxi kiritilmagan savdo foydaga qo'shilmaydi va alohida ko'rsatiladi. Tan narx mijozlarga hech qayerda yuborilmaydi.

### Kunlik PDF
Har kuni soat 19:00 da (Toshkent, `REPORT_HOUR`) bot barcha adminlarga ikkita fayl yuboradi: **Hisobot** (savdo, foyda, buyurtmalar)
va **Mahsulotlar** (rasmlari, nomi va tavsifi uch tilda, tan va sotiladigan narxi). Server shu paytda o'chiq bo'lsa — yonganda yuboradi.
Istalgan paytda olish: botda `/hisobot`. Kod: `pdf-report.js`, `daily-report.js`; oxirgi yuborilgani — bazadagi `state` jadvalida.

### Zaxira va tiklash
Shu paytning o'zida asosiy adminga (`ADMIN_CHAT_ID`, faqat shaxsiy chat) **Zaxira** zip ham boradi: mahsulotlar, buyurtmalar, mijozlar, adminlar va hamma rasmlar
(`backup.js`; bot tokeni va kirish sessiyalari kirmaydi). Tiklash:

```
powershell -ExecutionPolicy Bypass -File run\stop-bot.ps1
npm run restore -- C:\yo'l\TexMedik-Zaxira-2026-12-24.zip
powershell -ExecutionPolicy Bypass -File run\start-bot.ps1
```

Oldingi `data/` o'chirilmaydi, `data-eski-...` nomi bilan qoladi. Loyiha kodi zaxiraga kirmaydi, uning nusxasini alohida saqlang.

## Tillar (uz / ru / en)
Birinchi ochilishda Telegram tili olinadi (mos kelmasa — o'zbekcha). Tilni mini app'da yuqoridagi bayroq tugmasi,
botda «🌐 Til» tugmasi yoki `/lang` bilan almashtirish mumkin — tanlov ikkalasida ham bir xil bo'ladi.
Admin kartalari admin (yoki guruh) chatida `/lang` bilan tanlangan tilda keladi.

- `webapp/src/i18n/dict.js` — mini app matnlari
- `server-i18n.js` — bot xabarlari
- `webapp/src/admin/texts.js` — admin panel matnlari
- Mahsulot va kategoriya nomlari admin panelda uch tilda yoziladi (ruscha/inglizchasi bo'sh bo'lsa — o'zbekchasi ko'rinadi).

## Ishga tushirish
Kerak: **Node.js 22.13+** (SQLite Node ichida keladi, alohida o'rnatilmaydi).

```
npm install
npm run build      # React ilovani dist/ ga yig'adi
npm start          # bot + server (http://localhost:3000)
```

1. `.env.example` dan nusxa olib `.env` yarating va `BOT_TOKEN` ni yozing.
2. Mini app faqat **HTTPS** manzilda ochiladi. Sinash uchun tunnel ishlating:
   `cloudflared tunnel --url http://localhost:3000`.
   Chiqqan `https://....trycloudflare.com` manzilini `WEBAPP_URL` ga yozing va serverni qayta ishga tushiring.
3. Botga `/myid` yozing va chiqqan raqamni `ADMIN_CHAT_ID` ga yozing (guruh ID ham bo'ladi).
4. Botga `/start` yozing va «🛍 Do'konni ochish» tugmasini bosing.

### Dizayn ustida ishlash (hot reload)
```
npm start          # 1-terminal: API server (3000)
npm run dev        # 2-terminal: Vite (http://localhost:5173), /api so'rovlari 3000 ga uzatiladi
```

## Ma'lumotlar qayerda saqlanadi
Hammasi bitta SQLite bazada — `data/texmedik.db` (`storage.js`), yuklangan rasmlar — `data/uploads/`.
Jadvallar: `categories`, `products`, `orders`, `users`, `admins`, `sessions`, `state`; `order_items` — buyurtmalardagi mahsulotlar (view).
Har yozuv to'liq holda `data` ustunida (JSON), qolgan ustunlar undan o'zi hisoblanadi. Ko'rish uchun: DB Browser for SQLite.
Bot ma'lumotni xotirada ushlab turadi — bazani qo'lda o'zgartirishdan oldin botni to'xtating.

Eski JSON fayllar (`orders.json`, `catalog.json`, ...) birinchi ishga tushishda bazaga o'zi ko'chadi va `data/json-eski/` ga olib qo'yiladi.
**`data/` papkasidan zaxira nusxa olib turing**: unda buyurtmalar, narxlar va tan narxlar bor.

Baza hali yo'q bo'lsa, server katalogni birinchi ishga tushganda `webapp/public/data/products.json` dan yaratadi.
`npm run scrape` faqat shu boshlang'ich faylni yangilaydi — mavjud katalogga ta'sir qilmaydi.

## Fayllar
- `server.js` — bot (long polling), `dist/` va `webapp/public/` dan fayllar, `/api/order` (narxlar serverda qayta hisoblanadi, Telegram imzosi tekshiriladi).
  Oddiy brauzerdan ham buyurtma berish mumkin: adminga «🌐 Brauzerdan» belgisi bilan boradi, soni cheklangan (10 daqiqada bitta IP dan 5 ta, bitta raqamdan 3 ta).
  Mijoz «Telegram'da kuzatish» tugmasi (`t.me/<bot>?start=o_<kalit>`) orqali buyurtmani o'z hisobiga ulaydi.
- `catalog.js` — katalog (mahsulot, kategoriya, rasm yuklash), `catalog-seed.js` — boshlang'ich kategoriyalar, `stats.js` — hisob-kitob.
- `webapp/src/` — React ilova:
  - `admin/` — admin panel (alohida yuklanadi)
  - `main.jsx`, `App.jsx` — kirish nuqtasi, navigatsiya, Telegram «Orqaga» tugmasi
  - `store.jsx` — umumiy holat (savat, sevimlilar, forma), localStorage ga saqlash
  - `pages/` — Home, Favorites, Cart, Checkout, Success, History
  - `components/` — StudioHero (vitrina), StudioCard (kartochka), ProductSheet, TabBar/TopBar, Stepper, ikonalar
  - `lib/` — Telegram yordamchilari, formatlash, klaviatura (`keyboard.js`)
  - `styles.css` — ranglar va umumiy elementlar (yorug'/qorong'i mavzu, 320px dan desktopgacha), `studio.css` — bosh sahifa dizayni
- `webapp/public/` — `data/products.json` va mahsulot rasmlari.
- `scripts/scrape.mjs` — saytdan mahsulotlarni yig'ish.
- `storage.js` — SQLite baza (`data/texmedik.db`, avtomatik yaratiladi).
