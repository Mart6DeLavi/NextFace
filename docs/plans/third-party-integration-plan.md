# План: интеграция сторонних сайтов (полный пакет)

Дата: 2026-12-09
Статус: план согласован, реализация не начата

## Контекст

Базовый API для сторонних сайтов уже существует (Phase 7):

- `POST /api/applications` — создание приложения, Client ID и одноразовый Client Secret;
- `GET /api/integration/authorize` — выдача одноразового кода и redirect;
- `POST /api/integration/token` — обмен кода на JWT (только с сервера);
- `GET /api/integration/userinfo` — `id` и `email`;
- SDK `sdk/javascript` и demo-client `demo-client/`.

Не хватает продуктового слоя, чтобы сторонний разработчик мог подключиться
самостоятельно: UI для управления приложениями, экрана согласия, документации,
распространяемого SDK, OpenAPI и базовой защиты.

## Этап 1. Developer Portal UI

**Frontend**

- `services/api.ts`: типы `Application`, `ApplicationCreated`, `ClientSecret`;
  функции `listApplications`, `createApplication`, `rotateApplicationSecret`,
  `deleteApplication`.
- `app/developer/page.tsx` (защищённая): форма создания (name, redirect URL),
  список приложений с Client ID (копирование), redirect URL и датой; действия
  Rotate secret и Delete с подтверждением; секрет показывается один раз
  в модальном окне с предупреждением.
- `SiteHeader`: ссылка Developer для авторизованных.
- README: строка `/developer` в таблице страниц.

**Backend:** изменений не требуется — `/api/applications` уже поддерживает
list/create/get/rotate/delete.

## Этап 2. Экран согласия

Сейчас `/authorize` выдаёт код молча. Добавляем явное подтверждение.

**Backend**

- `GET /api/applications/public/{clientId}` (permitAll) → `{name}`.
  Только имя, без redirect URL и владельца.
- `GET /api/integration/authorize/context?client_id&redirect_uri` (JWT) →
  `{applicationName, clientId, redirectUri}`; валидирует клиента и redirect.
- `GET /api/integration/authorize` получает флаг `deny`; при `deny=true`
  возвращает redirect с `error=access_denied&state=...` (те же проверки
  клиента и redirect).
- Тесты: context (успех, неизвестный клиент, чужой redirect), deny-redirect.

**Frontend**

- `/authorize` сначала запрашивает context и показывает:
  «Приложение X запрашивает доступ к вашему email», кнопки Allow / Deny.
- Allow → существующий authorize; Deny → authorize с `deny=true`.

## Этап 3. Full-screen layout

Весь сайт должен занимать весь экран, без «узкой колонки» по центру.

- Общий app shell: `min-h-dvh w-full`, sticky header, контент растягивается
  на всю ширину с внутренними отступами (не `max-w-5xl`).
- Лендинг, `/login`, `/register`, `/dashboard`, `/settings`, `/developer`,
  `/authorize` — full-screen секции; дашборд и портал используют всю ширину
  (сетка карточек, а не центрированная карточка).
- Demo-client (`demo-client/public/index.html`) — тоже full-screen: hero,
  кнопка входа, экран результата и ошибок занимают весь viewport.
- Проверить на ширинах от 360 px до 4K, без горизонтального скролла.

## Этап 4. Документация для интеграторов

Документация должна быть отдельным красиво оформленным разделом сайта, а не
только markdown-файлом в репозитории.

**Структура**

- Маршруты `/docs` и `/docs/[slug]` в Next.js, full-screen layout.
- Слева — дерево документации: группы разделов, вкладки/аккордеоны, поиск
  по заголовкам, подсветка активного пункта, sticky-поведение.
- По центру/справа — контент раздела: заголовки, breadcrumbs, оглавление
  «On this page» справа, навигация Previous / Next.
- На мобильных дерево сворачивается в drawer, контент остаётся читаемым.

**Содержимое разделов**

1. Introduction — что такое NextFace и как устроен вход через сторонний сайт.
2. Quick start — регистрация приложения, получение Client ID/Secret, первый
   redirect за 5 минут.
3. Authorization flow — схема (SVG/диаграмма), шаги, state, consent.
4. API reference — `/authorize`, `/token`, `/userinfo`, `/applications`:
   параметры, примеры запросов и ответов, коды ошибок.
5. SDK — подключение через `<script>` и ESM, `login()`, `handleCallback()`,
   `verifyState()`.
6. Errors — таблица кодов (`INVALID_CLIENT`, `INVALID_GRANT`,
   `INVALID_REDIRECT_URI`, `TOKEN_EXCHANGE_FAILED`, `RATE_LIMITED` и т.д.).
7. Security — секреты только на сервере, redirect URL, HTTPS, ограничения
   прототипа.

**Оформление примеров**

- Блоки кода с кнопкой Copy и вкладками языков: curl / Node.js / Python.
- Примеры JSON-ответов и ошибок.
- Изображения/схемы: диаграмма flow, скриншоты Developer Portal и consent.
- Без тяжёлых зависимостей: вкладки и поиск — собственные компоненты;
  подсветка кода — CSS (при необходимости лёгкий Prism).
- Тёмная и светлая темы, как в остальном сайте.

**Источник контента**

- `docs/third-party-integration.md` остаётся кратким справочником для
  репозитория; страницы `/docs` содержат тот же материал в оформленном виде
  (единый источник — markdown/MDX-файлы в `frontend/content/docs/`).
- Ссылки из корневого README, шапки сайта и `sdk/javascript/README.md`.
- Demo-client: обработка `error=access_denied`, более понятные ошибки
  конфигурации, обновлённый README.

## Этап 5. SDK как подключаемый файл

- `sdk/javascript/build.mjs` на esbuild (dev-зависимость): ESM + IIFE-бандл
  `dist/nextface.min.js` с глобальным `NextFace`.
- `package.json`: `scripts.build`, `exports`, `files`; бандл коммитим, чтобы
  `<script src=".../nextface.min.js">` работал без npm.
- Demo-client отдаёт бандл по `/sdk/nextface.js`.
- Проверка: `node`-импорт ESM и загрузка IIFE в demo-странице.

## Этап 6. OpenAPI

- `springdoc-openapi-starter-webmvc-ui` (2.8.x, совместим с Boot 3.5).
- Конфигурация: title/version/description, Bearer JWT security scheme.
- Аннотации `@Tag`/`@Operation` на контроллерах, `@SecurityRequirement` где
  нужен JWT.
- Разрешить `/v3/api-docs/**`, `/swagger-ui/**` в `SecurityConfig`.
- Ссылки в README. Оговорка: в production Swagger обычно закрывают.

## Этап 7. Защита и аудит интеграции

- In-memory rate limit для `POST /api/integration/token` по `clientId` + IP:
  по умолчанию 30 запросов в минуту, настройка
  `nextface.integration.token-rate-limit`; ответ `429 RATE_LIMITED`.
- Новые события аудита: `APPLICATION_CREATED`, `APPLICATION_SECRET_ROTATED`,
  `APPLICATION_DELETED`, `AUTHORIZATION_CODE_ISSUED`, `TOKEN_EXCHANGED`.
- `AuditService.recordForApplication(userId, applicationId, type, success)`;
  `application_id` наконец заполняется.
- Тесты на лимитер и аудит.

## Этап 8. Сквозная проверка и документация

- `scripts/e2e.py`: публичная информация о приложении, context, deny-flow,
  rate limit (429), `/v3/api-docs` 200, отдача IIFE-бандла; проверок станет ~50.
- Обновить PLAN.md (новые пункты, статус), README, `.env.example`.
- Зафиксировать в Known Issues: согласие не персистится (нет таблицы grants),
  поэтому отзыв доступа и список «connected applications» остаются на будущее;
  JWT после отзыва всё равно действует до истечения.

## Решения по умолчанию

- Лимит token endpoint: 30/мин на clientId+IP, в памяти инстанса.
- Swagger открыт во всех профилях (для прототипа).
- IIFE-бандл коммитится в репозиторий.
- Новых таблиц не добавляем — grants/revocation вне этого пакета.

## Оценка

6–8 итераций (добавились full-screen layout и раздел `/docs`).
