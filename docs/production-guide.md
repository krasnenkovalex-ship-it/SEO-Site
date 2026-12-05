# SEO-Site — подготовка к публикации на Cloudflare Pages

## Статус
Исходный `main` в репозитории — разработка. Production-домен и идентификаторы аналитики пока не утверждены. Не публиковать весь репозиторий: каталог выдачи только `dist/`. Превью доступно для просмотра, но не предназначено для индексации. Node.js 20+; рекомендуем 22. Клиентский код и сборка не требуют npm-зависимостей.

## 1. Сборка и первый просмотр
```
npm run test:content
npm run test:release
npm run build:preview
```
В `dist/` — HTML главной, страница примеров, 404, CSS, JS, favicon, PNG для соцсетей, robots.txt и `_headers`. В preview есть `noindex, follow` на главной и X-Robots-Tag: noindex на всех путях. `sitemap.xml` и production canonical отсутствуют. Robots.txt разрешает обход, чтобы робот мог увидеть noindex. Это не закрытый доступ: если нужен приватный просмотр, включить Cloudflare Access.

Cloudflare: Workers & Pages → Create / Pages → Connect to Git → выбрать `krasnenkovalex-ship-it/SEO-Site`, production branch `main`, Framework preset None, Root directory — корень репозитория, Build command `npm run test:content && npm run test:release && npm run build:preview`, Build output directory `dist`. Установить Node 22 в настройках build. Первый полученный pages.dev URL можно использовать для проверки и показа; это ещё не индексируемый production. Можно также загрузить ZIP содержимого `dist/` через Direct Upload; при дальнейшем изменении способа публикации сверить ограничения проекта в Cloudflare.

## 2. Переход в production
1. Утвердить реальный HTTPS-адрес; это может быть постоянный пользовательский домен или уже назначенный Pages URL. Не подставлять предполагаемый `seo-v-top.by` без согласования. При custom domain — подтвердить владение и настройку DNS/HTTPS в Cloudflare. Для уже работающего домена сперва проверить, что нельзя потерять действующий сайт/почту.
2. В production environment Cloudflare установить `SITE_ORIGIN` равным утверждённому HTTPS origin (без пути, query, fragment и порта). Это обычная публичная настройка, не секрет. Сборщик проверяет синтаксис, но не владение или DNS. `CF_PAGES_BRANCH` используется в режиме --cloudflare: только main строится как production; остальные — preview. На main отсутствие SITE_ORIGIN останавливает сборку.
3. Изменить Build command на `npm run test:content && npm run test:release && npm run build:cloudflare`. Output `dist`. Повторно развернуть main. Для ручной production-сборки: установить SITE_ORIGIN в окружении и выполнить `npm run build:production`. Не публиковать fixture из тестов.
4. Проверить исходный HTML: один абсолютный self-canonical, OG URL и image, WebSite/WebPage/Person/Service IDs на том же origin. Sitemap содержит единственный индексируемый URL `/`. Демонстрационные `/examples/` и 404 имеют noindex и не попадают в карту.
5. Cloudflare автоматически перенаправляет HTML URL к extension-less маршрутам. Корневой 404.html нужен, чтобы не было SPA fallback с HTTP 200 на несуществующих путях. В production внутренняя ссылка на образцы — `examples/`; ссылки обратно — `../#expertise`, `../#prices`. В архиве preview остаются файловые href.
6. Если primary origin — custom domain, `_headers` задаёт noindex для pages.dev зеркал. Дополнительно настроить постоянный redirect назначенного pages.dev хоста на основной домен средствами Cloudflare и проверить его; не включать правило, пока фактические хосты не определены. Если primary origin именно pages.dev, глобально не блокировать этот хост. Branch preview отдельно получает noindex.
7. Проверить robots.txt на опубликованном сервере, Cloudflare AI Crawl Control / managed robots, WAF, Bot Fight/Rate Limiting: разрешающий robots.txt сам по себе не отменяет сетевые блокировки. Не отключать защиту сайта целиком. Убедиться, что Googlebot, YandexBot и разрешённые AI crawler могут получить HTML/CSS. `noindex` не является запретом на доступ или обучение моделей.

## 3. Проверка опубликованного сайта
```
npm run test:live
```
Требует `SITE_ORIGIN` в окружении и работающего HTTPS-сайта. Проверяет 10 групп: 200 главной, robots/canonical, CSP/JSON-LD и цены, robots.txt, sitemap, noindex примеров, настоящую 404, UTM canonical, clean redirects, MIME ресурсов и OG PNG. Если хостинг отличается от Pages — настроить постоянные редиректы и заголовки средствами этого хостинга; `_headers` понимает именно Cloudflare Pages.

Ручная приёмка: Chrome/Android и Safari/iOS, открытие Telegram/Instagram из встроенного браузера Instagram, возврат из примеров на цены; Rich Results Test/Schema Markup Validator; PageSpeed Insights/Lighthouse на живой странице; Web Vitals после накопления данных. Сайт лёгкий по размерам, но это не измерение CWV. Проверить `<head>` на отсутствие noindex после перехода в production. Не ставить ссылки в публичный профиль как окончательный индексируемый сайт до завершения этой проверки.

## 4. GSC и Яндекс Вебмастер
- Добавить именно утверждённый домен, подтвердить владение реальными DNS/meta данными владельца; никаких фиктивных токенов.
- Отправить sitemap.xml; проверить URL главной, доступность обхода и выбранный Google canonical; в Яндекс Вебмастере проверить зеркала/индексацию. UTM и gclid не закрывать robots.txt: канонизация осуществляется canonical, в sitemap только чистый URL.
- Следить за показами, кликами, CTR, позицией и страницами. Региональная семантика, KD и БАР остаются отдельным исследованием, не считать их завершёнными из-за технической сборки.

## 5. Аналитика: подготовленные события, сбор выключен
`assets/analytics.js` подключён локально. По умолчанию ни одного обращения к сервисам аналитики, нет сторонних SDK, идентификаторов, cookies/localStorage. Модуль только адаптер: не инициализирует GA4/Метрику, не устанавливает consent banner и не подтверждает правовое соответствие. Владелец должен создать **свои** счётчики, согласовать политику обработки данных и механизм согласия/отзыва, затем подключить официальные SDK и расширить CSP для необходимых проверенных endpoints. Не использовать счётчики других проектов.

| Event / цель | Что фиксируем | Интерпретация |
|---|---|---|
| seo_contact_click | переход в личный Telegram или Instagram в контактном блоке | микро-конверсия, не заявка |
| seo_tariff_click | переход к тарифу/ценам по якорю | интерес к стоимости |
| seo_samples_click | переход на примеры работ | интерес к результату |
| seo_cases_click | переход в Telegram-канал с кейсами | просмотр доказательств |
| seo_profile_click | переход в профессиональный Instagram | интерес к специалисту |

Параметры: `channel`, `placement`, `offer`; для GA4 также routing `send_to`. Для события контакта offer: optimization/promotion/geo/free_audit/general. Содержимое черновика, URL клиента, переписка, контактные данные и произвольные UTM значения не передаются адаптером. Самостоятельно загруженные SDK могут собирать стандартные данные; конфигурацию согласовать отдельно. Навигация не задерживается, поэтому событие не гарантированно доставлено при мгновенном уходе. Не включать Webvisor без отдельного решения.

После подключения выбранного SDK и механизма согласия:
- вызвать `window.seoAnalytics.configure({ga4Id: ... , metrikaId: ...})` с реальными ID (неиспользуемый сервис — null);
- `window.seoAnalytics.setConsent(true)` только после соответствующего выбора пользователя; при отзыве вызвать `setConsent(false)` или `disable()` и остановить соответствующий SDK/хранение через CMP;
- в Метрике создать цели «Целевое событие» с указанными именами (reachGoal); в GA4 проверить DebugView/Realtime и при необходимости создать пользовательские определения параметров;
- **не** использовать `generate_lead` и не считать переход в мессенджер фактом заявки. Реальная заявка — полученное сообщение и подтверждение интереса; вести обезличенный реестр или CRM, связать источник с подтверждённым обращением с согласия. Сбор данных и интеграции сейчас не активны.

## 6. Ссылки на официальные материалы
- Cloudflare: https://developers.cloudflare.com/pages/configuration/build-configuration/
- Cloudflare routes/404: https://developers.cloudflare.com/pages/configuration/serving-pages/
- Cloudflare headers/preview: https://developers.cloudflare.com/pages/configuration/headers/ ; https://developers.cloudflare.com/pages/configuration/preview-deployments/
- Google canonical: https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- GA4 events: https://developers.google.com/analytics/devguides/collection/ga4/reference/events
- Метрика reachGoal: https://yandex.ru/support/metrica/ru/objects/reachgoal

Права на фото/отзывы и скриншоты кейсов проверяются перед публикацией. Social card 1200×630 построена на фирменных цветах, имени и утверждённых ценах; при изменении цен обновить изображение и OG alt. В `deploy/social-card.b64` хранится исходный PNG в base64 для переносимой сборки, а пользователю выдаётся обычный PNG.
