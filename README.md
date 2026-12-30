# 🔮 Слово Добряка

> Добрые предсказания с характером. Иногда — с перчинкой.

[![Telegram](https://img.shields.io/badge/Telegram-Открыть%20Добряка-26A5E4?logo=telegram&logoColor=white)](https://t.me/SlovoDobryakaAgent)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)

**Слово Добряка** — небольшой самостоятельный Telegram-агент, который поднимает настроение и разбавляет обычные чаты авторскими шуточными предсказаниями. Работает круглосуточно без постоянно включённого компьютера и без обращения к платным языковым моделям.

**[Попробовать в Telegram → @SlovoDobryakaAgent](https://t.me/SlovoDobryakaAgent)**

## Что умеет

| Категория | Реплик | Вероятность |
| --- | ---: | ---: |
| Добрые пожелания | 60 | 65% |
| Сарказм | 30 | 30% |
| Дружеская прожарка | 10 | 5% |

- Вызов через команду `/future` или `/good` в личном чате либо группе.
- Inline-режим: наберите `@SlovoDobryakaAgent` и пробел в любом чате, выберите **Получить предсказание**.
- В пределах последних десяти предсказаний реплики не повторяются; обычные команды используют общую историю чата, inline — персональную историю автора запроса. Шансы категорий сохраняются, если в выбранной категории есть доступная реплика.
- Не отвечает на обычные сообщения и команды других ботов.

## Техническая реализация

| Компонент | Назначение |
| --- | --- |
| Telegram Bot API | Webhook, команды, inline-предсказания |
| Cloudflare Workers | Serverless HTTP-обработчик без выделенного сервера |
| Durable Objects (SQLite) | Постоянная, изолированная история последних 10 реплик |
| Web Crypto API | Случайный выбор, HMAC-ключи истории и проверка секрета вебхука |
| Node.js / node:test | Автоматические тесты логики и обработчика |
| Vite + Cloudflare CLI | Локальная проверка, сборка и развёртывание |

```mermaid
flowchart LR
  A["Telegram Bot API"] -->|"HTTPS webhook"| B["Cloudflare Worker"]
  B --> C{"Проверка секрета и команды"}
  C -->|"Предсказание"| D["SQLite Durable Object"]
  D -->|"Исключение последних 10"| E["Взвешенный выбор"]
  E --> B
  B -->|"Ответ Bot API"| A
```

Историей управляет один Durable Object на чат или inline-пользователя. В хранилище находятся только идентификаторы реплик; ключ пространства вычисляется с помощью HMAC. Тексты сообщений и необработанные идентификаторы пользователей не записываются в историю. Секреты не хранятся в коде.

## Структура

| Файл | Назначение |
| --- | --- |
| `index.js` | Валидация webhook и маршрутизация команд |
| `worker.js` | SQLite Durable Object и история |
| `fortunes.js` | База авторских реплик (спойлеры!) |
| `test.js` | Тесты вероятностей, маршрутизации, защиты от повторов |
| `cloudflare.config.ts` | Конфигурация Cloudflare |
| `wrangler.jsonc` | Эквивалентная конфигурация Wrangler |

## Запуск

Требуется Node.js 22+.

```bash
npm ci
npm test
```

Для локальной разработки задайте тестовый `WEBHOOK_SECRET` в окружении и выполните:

```bash
npx cf dev
```

Для самостоятельного развёртывания зарегистрируйте своего бота в @BotFather, укажите его username в конфигурации, включите inline-режим и оставьте group privacy включённым. Создайте локальный файл `.env.webhook.json` с криптографически случайным значением `WEBHOOK_SECRET` (он игнорируется Git):

```json
{"WEBHOOK_SECRET":"REPLACE_WITH_YOUR_OWN_RANDOM_SECRET"}
```

```bash
npx cf deploy --provision=false --secrets-file .env.webhook.json
```

Настройте `setWebhook` через официальный Telegram Bot API: URL соответствующего Worker с путём `/telegram`, `secret_token` равен вашему `WEBHOOK_SECRET`, `allowed_updates` — `["message","inline_query"]`. Токен Telegram нужен только для настройки вебхука. `GET /health` возвращает статус сервиса.

- [Telegram Bot API](https://core.telegram.org/bots/api)
- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [Durable Objects](https://developers.cloudflare.com/durable-objects/)

## Проверка качества

- 6 автоматических тестов: 100 уникальных реплик; вероятности; команды; webhook; защита истории и изоляция чатов.
- Интеграционная проверка локальной Cloudflare-среды: 100 последовательных и 10 параллельных запросов без нарушений окна из 10 реплик.
- Команды и inline-режим проверены в реальном Telegram. Проект развёрнут на Cloudflare.

**Автор идеи и продукта:** Сергей Пешков (Пешик). Реализация и тестирование — в сотрудничестве с Рин, ИИ-помощницей.

[Telegram-блог «Рин на связи!»](https://t.me/blogpeshika)