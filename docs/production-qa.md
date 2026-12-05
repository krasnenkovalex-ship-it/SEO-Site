# PRODUCTION & TECHNICAL SEO — QA, 05.12.2026

## Реализовано
- Две сборки: preview (`noindex`) и production (требует утверждённого HTTPS origin). Cloudflare branch mode строит production только для main. Сайт пока не опубликован.
- Только whitelist публичных файлов в dist; документация, исходное ядро, QA и тесты не выгружаются. Исходный index дополнительно noindex, чтобы прямое случайное размещение исходника не стало индексируемым релизом. Production-сборщик заменяет meta robots на index, follow.
- Canonical, sitemap.xml, robots Sitemap, og:url, абсолютные Schema IDs, WebSite и OG image генерируются на одном утверждённом origin. Примеры и 404 не включены в sitemap. PNG 1200×630 — реальная брендированная карточка без фото, чужих логотипов и выдуманных результатов.
- Cloudflare `_headers`: nosniff, referrer policy, запрет frame, camera/mic/geolocation, CSP self + пересчитываемый hash JSON-LD; noindex на preview и на демонстрационных URL. Для custom domain pages.dev зеркала получают noindex. Сетевое поведение правил не проверено на Cloudflare.
- Analytics adapter: пять событий; нет SDK, ID и сетевых обращений до согласованного внедрения. Клики отдельно от фактических заявок. Правовые тексты не выдуманы.

## Автоматические тесты
Node v22.16.0: `npm run test:release` — **10/10 PASS**, preview build — PASS, production без SITE_ORIGIN — ожидаемый отказ. Production протестирован в памяти с зарезервированным fixture, который CLI production отвергает; fixture не опубликован и не входит в архив превью. Тесты проверяют validation origin, robots/canonical/sitemap/OG, noindex, чистые ссылки, 404-файл, Schema/Offer, неизменность main, PNG и CSP hash, whitelist, ветки и production-origin модель внутренних событий аналитики. Тесты не проверяют реальное владение доменом, DNS или заголовки хостинга.

## Chromium / Playwright (offline)
Воспроизведение: `CHROMIUM_PATH=/usr/bin/chromium python scripts/check-analytics.py` при установленном Playwright (или playwright install chromium). `page.set_content`: точные копии HTML, CSS и JS с inline тестовой загрузкой, APIs gtag/ym замоканы, реальных запросов нет. Viewports 320, 390, 768, 900, 1024, 1440 px: **6/6 PASS**, 0 горизонтальных переполнений, 0 page errors, 0 внешних запросов. Проверены исходные CTA, различение двух тарифов, бесплатного разбора, GEO, Instagram профиля и канала кейсов, отсутствие событий до configure/consent и после отзыва, ошибочные ID, меню и раскрытие первых элементов услуг/FAQ. Якорь цен проверен в Chromium; переход на examples классифицирован в Node VM с моделью HTTPS origin. Полноценный browser page.goto на HTTP localhost и HTTPS fixture, даже с route interception, запрещён средой (ERR_BLOCKED_BY_ADMINISTRATOR). Поэтому реальная загрузка локальных ресурсов через HTTP, переход между страницами на домене, CSP enforcement, доставка событий и внешние мессенджеры не подтверждены.

## SEO regression
Текст внутри main неизменен побайтно в исходнике относительно trust-stage, кроме генерируемых production href (текст тот же). Старые измерения из trust-qa остаются действительными для текста: 1124 токена main, лемма «сайт» 44 (3,91% внутреннего подсчёта), 8/8 планов exact/near, 43 MUST и 9 SHOULD. Внешние Advego, БАР и региональная частотность не проверены. Сборочные тесты сравнили нормализованный main в preview и fixture production. Цена 500/1500 и одна H1 сохранены. Технические изменения не подтверждают рост выдачи или Core Web Vitals.

## Release status
PREVIEW_BUILD=PASS; PRODUCTION_FIXTURE=PASS; UI_OFFLINE=PASS; ANALYTICS_MOCK=PASS; ANALYTICS_LIVE=NOT_CONFIGURED; LIVE_HTTP_QA=NOT_RUN; PRODUCTION_DEPLOY=NOT_DEPLOYED. До production нужен выбранный реальный домен, размещение, live-check (скрипт подготовлен), Safari/мессенджеры/скорость и согласованная аналитика. Открытые кейсы требуют доказательств владельца.
