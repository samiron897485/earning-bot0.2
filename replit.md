# Workspace

## Overview

pnpm workspace monorepo using TypeScript. L1 Telegram Bot Earning System with tracking webpage.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: In-memory mock (JS objects) — Firebase Firestore ready
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (ESM bundle)
- **Telegram Bot**: node-telegram-bot-api

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   └── api-server/         # Express API server + Telegram Bot
│       ├── src/
│       │   ├── bot/bot.ts       # Telegram Bot logic
│       │   ├── db/mockDb.ts     # In-memory mock database
│       │   ├── routes/api.ts    # API routes
│       │   └── app.ts           # Express app setup
│       └── public/
│           ├── task.html        # Tracking page (20s countdown + scroll detection)
│           └── admin.html       # Admin panel
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## L1 Earning System Features

### Telegram Bot Commands
- `/start` — স্বাগত বার্তা
- `/tasks` — বর্তমান টাস্ক দেখুন (Start Task / Skip Task বাটন)
- `/balance` — কয়েন ব্যালেন্স দেখুন

### Admin Features
- Admin যেকোনো বার্তায় URL পাঠালে সয়ংক্রিয়ভাবে টাস্ক তৈরি হয়
- Admin Panel: `/public/admin.html`

### API Endpoints
- `GET  /api/tasks` — সক্রিয় টাস্ক তালিকা
- `GET  /api/task/:taskId` — নির্দিষ্ট টাস্কের তথ্য
- `GET  /api/user/:userId` — ব্যবহারকারীর তথ্য
- `GET  /api/current-task/:userId` — ব্যবহারকারীর বর্তমান টাস্ক
- `POST /api/complete-task` — টাস্ক সম্পন্ন করুন (taskId, userId)
- `POST /api/add-task` — নতুন টাস্ক যোগ করুন (link)

### Tracking Page
- URL: `/task?taskId=XXX&userId=YYY`
- 20 সেকেন্ড কাউন্টডাউন
- প্রতি 2 সেকেন্ডে স্ক্রোল না করলে টাইমার থামে
- সম্পন্ন হলে `/api/complete-task` কল হয়

### Task Rules
- একবারে একটি টাস্ক দেখায়
- 12 ঘন্টা পরে টাস্ক মেয়াদ শেষ
- স্কিপ করলে পরবর্তী টাস্ক দেখায়
- সম্পন্ন করলে +1 কয়েন

## Environment Variables

```
TELEGRAM_BOT_TOKEN=your_bot_token_here
BASE_URL=https://your-domain.replit.app
ADMIN_IDS=123456789,987654321   # comma-separated Telegram user IDs
PORT=8080
```

## Setup

1. @BotFather থেকে Bot Token নিন
2. `TELEGRAM_BOT_TOKEN` secret সেট করুন
3. `BASE_URL` secret সেট করুন (Replit domain)
4. `ADMIN_IDS` secret সেট করুন (optional)

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server + Telegram Bot

- Entry: `src/index.ts`
- Bot: `src/bot/bot.ts`
- DB: `src/db/mockDb.ts`
- Routes: `src/routes/api.ts`, `src/routes/health.ts`
- Static: `public/task.html`, `public/admin.html`

### `lib/db` (`@workspace/db`)

Database layer (currently unused, Firebase/Drizzle ready)

### `lib/api-spec` (`@workspace/api-spec`)

OpenAPI spec + codegen
