# Публікація контенту з CMS на сайт (`POST /api/content/upload`)

Дата: 05.12.2026. Документ для розробника CMS.

## Що змінилося

**Раніше:** сайт (Node) сам запитував у CMS `GET {CMS}/content` раз на 15 секунд, з ETag і `X-Content-Revision`.

**Тепер:** сайт більше нічого не запитує в CMS. Коли редактор натискає «Опублікувати», **CMS сама надсилає весь каталог на сайт** одним запитом `POST /api/content/upload`.

Сайт приймає файл і робить дві речі:

1. Зберігає отриманий файл як бекап у папці з контентом: `server/data/vortex-DD-MM-YYYY-<timestamp>.json`.
   Наприклад: `vortex-05-12-2026-1796473886447.json`. Дата береться за київським часом, `<timestamp>` — Unix-час у мілісекундах.
2. Записує той самий вміст в основний файл `server/data/vortex.json`.

Сайт починає показувати новий контент одразу після відповіді `201`. Ні перезапуск, ні білд не потрібні.

**На Vercel (задано `MONGODB_URI`)** файлів немає: та сама версія зберігається в MongoDB
(колекції `content_versions` і `content`), а `backup` у відповіді — її ідентифікатор у тому ж форматі.
Інстанс, що прийняв запит, показує новий контент одразу, решта — протягом 30 секунд.
Контракт запиту й відповідей для CMS від цього не змінюється.

Ендпоінти `GET {CMS}/content`, `GET {CMS}/content/media`, а також заголовки `ETag` і `X-Content-Revision` сайту більше не потрібні. Їх можна не підтримувати.

## Запит

```
POST https://<домен сайту>/api/content/upload
Authorization: Bearer <CMS_UPLOAD_SECRET>
Content-Type: application/json

{ "ua": {...}, "cz": {...}, "sk": {...}, "en": {...}, "pl": {...} }
```

- **Адреса:** домен сайту + `/api/content/upload`. Наприклад, `https://crm-vortex.com/api/content/upload`. Для тестового сайту — його домен.
- **Авторизація:** `Authorization: Bearer <секрет>`. Секрет — випадковий рядок довжиною щонайменше 32 символи (наприклад, `openssl rand -hex 32`). Його генерує власник сайту і передає вам окремо, не через git і не в листуванні відкритим текстом. На сайті він зберігається у змінній `CMS_UPLOAD_SECRET`. Для тестового і production-сайтів секрети різні.
- **Тіло:** весь каталог у форматі JSON, кодування UTF-8. Формат той самий, що й раніше віддавав `GET {CMS}/content`, і той самий, що у файлі [`server/data/vortex.json`](../../server/data/vortex.json). Це рівно п'ять ключів верхнього рівня (`ua`, `cz`, `sk`, `en`, `pl`), без обгортки на кшталт `{"data": ...}`. Повний опис полів — у [field-mapping.md](field-mapping.md).
- **Розмір:** до 10 МБ (зараз каталог займає близько 190 КБ).
- **Ім'я файлу передавати не треба:** сайт генерує його сам. Multipart (`multipart/form-data`) не підтримується, потрібен саме JSON у тілі запиту.
- **Тільки HTTPS.** Через HTTP секрет пішов би відкритим текстом.

## Відповіді

| Код | Тіло | Що означає | Що робити CMS |
|---|---|---|---|
| `201` | `{"ok":true,"backup":"vortex-05-12-2026-1796473886447.json","savedAt":"2026-12-05T12:31:26.447Z","bytes":185260}` | Контент збережено, сайт уже показує нову версію | Показати редактору «Опубліковано». Можна зберегти `backup` в історії публікацій |
| `400` | `{"message":"Некоректний JSON."}` | Тіло не є валідним JSON | Помилка в CMS, не повторювати |
| `401` | `{"code":"UNAUTHORIZED"}` | Немає заголовка `Authorization` або секрет неправильний | Перевірити секрет, не повторювати |
| `405` | `{"code":"METHOD_NOT_ALLOWED"}` | Використано не `POST` | — |
| `413` | `{"message":"Запит завеликий."}` | Тіло більше 10 МБ | — |
| `415` | `{"code":"UNSUPPORTED_MEDIA_TYPE"}` | `Content-Type` не `application/json` | — |
| `422` | `{"code":"CONTENT_INVALID"}` | Каталог не пройшов перевірку (див. нижче). **Сайт залишився на попередній версії** | Показати редактору помилку, не повторювати |
| `503` | `{"code":"CONTENT_UPLOAD_DISABLED"}` | На сайті не налаштовано `CMS_UPLOAD_SECRET` | Повідомити власника сайту |
| `503` | `{"code":"CONTENT_STORAGE_READ_ONLY"}` | Сайт не може писати файли (сервер лише для читання, а `MONGODB_URI` не задано) | Повідомити власника сайту |
| `500` | `{"code":"CONTENT_STORAGE_FAILED"}` | Інша помилка запису на сервері | Можна повторити 1–2 рази з паузою |

Мережева помилка або таймаут: варто повторити запит. Публікація ідемпотентна, тож повтор просто створить ще один бекап і перезапише `vortex.json` тим самим вмістом. Рекомендований таймаут — 30 секунд.

## Що перевіряє сайт (причини `422`)

Перевірки ті самі, що раніше застосовувались до відповіді `GET {CMS}/content`:

- рівно п'ять мов `ua`, `cz`, `sk`, `en`, `pl`, кожна є об'єктом;
- у кожній мові є `homepage.title` і `homepage.subtitle` (рядки), об'єкт `ui`, у якому всі значення — рядки, масиви `FAQ` і `videos`, `contacts.workers` (масив), `settings.pricing_calculator` (об'єкт), `car_service.blocks` (масив);
- усі посилання (`target`, `href`, `url`, `path`, `link_href`, `cta_target`, `privacy_link` тощо) мають бути порожнім рядком, `#якорем`, шляхом від кореня `/...`, `https://...`, `mailto:` або `tel:`. `http://`, `javascript:` і `//host` відхиляються;
- шляхи до медіа (`image`, `image_src`, `image_path`, `photo_path`, `logo`, `icon`, `share_image` тощо) мають починатися з `https://` або `/`.

HTML у FAQ, відео та політиці конфіденційності сайт додатково очищує під час показу (allowlist у `shared/content-html.json`), тому він не є причиною `422`.

## Приклади

### PHP (cURL)

```php
<?php
$catalog = buildPublishedCatalog(); // ['ua' => [...], 'cz' => [...], 'sk' => [...], 'en' => [...], 'pl' => [...]]
$body = json_encode($catalog, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);

$ch = curl_init(rtrim(getenv('SITE_BASE_URL'), '/') . '/api/content/upload');
curl_setopt_array($ch, [
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => $body,
    CURLOPT_HTTPHEADER     => [
        'Content-Type: application/json',
        'Authorization: Bearer ' . getenv('SITE_CONTENT_UPLOAD_SECRET'),
    ],
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT        => 30,
]);
$response = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($status !== 201) {
    // показати редактору помилку і записати $status + $response у лог (без секрету)
}
```

Важливо: порожні об'єкти мають кодуватися як `{}`, а не `[]`. Для порожнього асоціативного масиву PHP за замовчуванням видає `[]`. Використовуйте `new stdClass()` або `(object) []` там, де очікується об'єкт (`ui`, `contacts`, `settings`, `pricing_calculator` тощо). Інакше сайт поверне `422`.

### curl (ручна перевірка)

```bash
curl -i -X POST "https://<домен сайту>/api/content/upload" \
  -H "Authorization: Bearer $SITE_CONTENT_UPLOAD_SECRET" \
  -H "Content-Type: application/json" \
  --data-binary @vortex.json
```

## Що лишається без змін

- **Preview чернеток** (`/?cms_preview=<токен>` і `/blog/preview/<id>?cms_preview=<токен>`) працює як раніше. Сайт перевіряє токен запитом `GET {CMS}/content/preview?token=...`, тож для preview на сайті має бути заданий `CMS_API_BASE_URL`. Якщо preview більше не потрібен, повідомте: його можна прибрати окремою задачею.
- **Блог** (`/blog/...`) і **заявки в Director** працюють як раніше. Це окремі API, ця зміна їх не стосується.

## Чек-лист для розробника CMS

1. Додати в налаштування CMS адресу сайту (`SITE_BASE_URL`) і секрет (`SITE_CONTENT_UPLOAD_SECRET`). Значення для test і production різні.
2. Після кожної публікації надсилати `POST /api/content/upload` з повним каталогом.
3. Показувати редактору результат: `201` — успіх, усе інше — помилка з кодом із таблиці вище.
4. Не логувати секрет і не передавати його в браузер (адмінка має надсилати запит із сервера CMS, а не з JavaScript у браузері).
5. Перевірити на тестовому сайті: опублікувати зміну заголовка, переконатися, що сайт її показує, і що повторна публікація без змін теж дає `201`.
6. Поллінг `GET {CMS}/content` з боку сайту вимкнено, тому ETag і ревізії можна не підтримувати.
