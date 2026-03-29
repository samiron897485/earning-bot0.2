import TelegramBot from "node-telegram-bot-api";
import {
  getUser,
  updateUser,
  getCurrentTaskForUser,
  addTask,
  deleteTask,
  getActiveTasks,
  getAllUsers,
  addWithdrawal,
  getWithdrawals,
  updateWithdrawal,
  getWithdrawalById,
  setPendingWithdraw,
  getPendingWithdraw,
  clearPendingWithdraw,
  setPendingTaskInput,
  clearPendingTaskInput,
  isPendingTaskInput,
  getUserByReferralCode,
  getAvailableTaskCount,
  getAdminConfig,
  updateAdminConfig,
  setPendingSettingInput,
  getPendingSettingInput,
  clearPendingSettingInput,
  setPendingWalletInput,
  getPendingWalletInput,
  clearPendingWalletInput,
} from "../db/mockDb.js";
import { logger } from "../lib/logger.js";

const ADMIN_IDS: string[] = (process.env.ADMIN_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);

export let bot: TelegramBot | null = null;
let BASE_URL = "";

const T = {
  bn: {
    welcome: (name: string) =>
      `🎉 স্বাগতম ${name}!\n\nটাস্ক সম্পন্ন করে কয়েন আয় করুন এবং উইথড্র করুন।`,
    main_menu: "🏠 প্রধান মেনু",
    tasks_btn: "📋 টাস্ক",
    balance_btn: "💰 ব্যালেন্স",
    settings_btn: "⚙️ সেটিংস",
    help_btn: "💬 হেল্প",
    referral_btn: "👥 রেফারেল",
    no_task: (avail: number, done: number) =>
      `😔 এখন কোনো টাস্ক নেই।\n\n📊 উপলব্ধ: ${avail} | ✅ সম্পন্ন: ${done}\n\nপরে আবার চেষ্টা করুন।`,
    task_title: "📋 *বর্তমান টাস্ক*",
    task_link: "🔗 লিংক",
    task_expire: "⏰ মেয়াদ",
    task_reward: "💰 পুরস্কার: 1 কয়েন",
    task_counter: (avail: number, done: number) => `📊 উপলব্ধ: ${avail} | ✅ সম্পন্ন: ${done}`,
    start_task_btn: "✅ টাস্ক শুরু করুন",
    skip_task_btn: "⏭️ স্কিপ করুন",
    next_task_btn: "⏭️ পরের টাস্ক",
    task_skipped: "⏭️ টাস্ক স্কিপ করা হয়েছে।",
    all_done: (done: number) => `✅ সব টাস্ক শেষ! মোট সম্পন্ন: ${done}\n\nনতুন টাস্কের জন্য অপেক্ষা করুন।`,
    balance_title: "💰 *আপনার ব্যালেন্স*",
    completed: "✅ সম্পন্ন টাস্ক",
    skipped: "⏭️ স্কিপ করা",
    withdraw_btn: "💸 উইথড্র করুন",
    history_btn: "📜 ইতিহাস",
    back_btn: "🔙 পিছনে",
    withdraw_ask_amount: (coins: number, minW: number, rate: number) =>
      `💸 উইথড্র করুন\n\nআপনার কয়েন: ${coins}\nসর্বনিম্ন উইথড্র: ${minW} কয়েন\n💱 রেট: ${minW} কয়েন = ₹${Math.round(minW / rate * 10) / 10} INR\n\nকত কয়েন উইথড্র করতে চান?`,
    withdraw_ask_whatsapp: "📱 আপনার WhatsApp নম্বর দিন (শুধু সংখ্যা, যেমন: 8801XXXXXXXXX):",
    withdraw_ask_name: "👤 অ্যাকাউন্ট হোল্ডারের নাম লিখুন:",
    withdraw_ask_qr: "📷 পেমেন্ট QR কোড আপলোড করুন (ছবি পাঠান):",
    withdraw_insufficient: (coins: number, minW: number) =>
      `❌ অপর্যাপ্ত কয়েন। আপনার কাছে ${coins} কয়েন আছে।\nসর্বনিম্ন ${minW} কয়েন দরকার।`,
    withdraw_invalid_amount: "❌ সঠিক সংখ্যা দিন।",
    withdraw_invalid_phone: "❌ সঠিক WhatsApp নম্বর দিন (শুধু সংখ্যা):",
    withdraw_invalid_name: "❌ সঠিক নাম দিন:",
    withdraw_invalid_qr: "❌ শুধু ছবি পাঠান (QR কোড ইমেজ):",
    withdraw_success: (amount: number, phone: string, name: string) =>
      `✅ উইথড্র অনুরোধ জমা হয়েছে!\n\n💰 পরিমাণ: ${amount} কয়েন\n📱 WhatsApp: ${phone}\n👤 নাম: ${name}\n\n⏳ অনুমোদনের পরে পেমেন্ট পাবেন।`,
    no_history: "📜 কোনো উইথড্র ইতিহাস নেই।",
    history_title: "📜 *উইথড্র ইতিহাস*",
    settings_title: "⚙️ *সেটিংস*",
    lang_btn: "🌐 ভাষা পরিবর্তন",
    current_lang: "বর্তমান ভাষা: 🇧🇩 বাংলা",
    select_lang: "🌐 ভাষা নির্বাচন করুন:",
    lang_set: "✅ ভাষা পরিবর্তন হয়েছে",
    help_text: (link: string) =>
      link
        ? `💬 *হেল্প*\n\nসাপোর্টের জন্য নিচের লিংকে যোগাযোগ করুন:`
        : `💬 *হেল্প*\n\n📋 টাস্ক - নতুন টাস্ক দেখুন\n💰 ব্যালেন্স - কয়েন ও উইথড্র\n⚙️ সেটিংস - ভাষা পরিবর্তন`,
    help_btn_contact: "📩 সাপোর্টে যোগাযোগ করুন",
    task_complete: (coins: number, avail: number, done: number) =>
      `🎉 টাস্ক সম্পন্ন! +1 কয়েন!\n\n💰 মোট কয়েন: ${coins}\n📊 উপলব্ধ: ${avail} | ✅ সম্পন্ন: ${done}`,
    min_time: "সেকেন্ড বাকি",
    withdraw_cancelled: "❌ উইথড্র বাতিল হয়েছে।",
    withdraw_approved: (amount: number) => `✅ আপনার ${amount} কয়েনের উইথড্র অনুমোদন হয়েছে!`,
    withdraw_rejected: "❌ আপনার উইথড্র অনুরোধ বাতিল করা হয়েছে।",
    cancel_btn: "❌ বাতিল",
    referral_title: "👥 *রেফারেল সিস্টেম*",
    referral_info: (code: string, link: string, total: number, earnings: number) =>
      `👥 *আপনার রেফারেল তথ্য*\n\n🔗 রেফারেল কোড: \`${code}\`\n📎 রেফারেল লিংক:\n\`${link}\`\n\n👤 মোট রেফারেল: ${total}\n💰 রেফারেল থেকে আয়: ${earnings} কয়েন`,
    referral_disabled: "❌ রেফারেল সিস্টেম এখন বন্ধ আছে।",
    referral_welcome: (bonus: number) => `🎁 রেফারেল বোনাস: +${bonus} কয়েন পেয়েছেন!`,
    coins_added: (amount: number, reason: string) => `🎉 আপনার ওয়ালেটে +${amount} কয়েন যোগ হয়েছে!\n📝 কারণ: ${reason}`,
    coins_deducted: (amount: number, reason: string) => `⚠️ আপনার ওয়ালেট থেকে ${amount} কয়েন কাটা হয়েছে।\n📝 কারণ: ${reason}`,
    my_id_btn: "🪪 আমার আইডি",
    my_id_text: (id: string) => `🪪 *আপনার User ID*\n\n\`${id}\`\n\nএই আইডি অ্যাডমিনকে দিন।`,
  },
  en: {
    welcome: (name: string) =>
      `🎉 Welcome ${name}!\n\nEarn coins by completing tasks and withdraw anytime.`,
    main_menu: "🏠 Main Menu",
    tasks_btn: "📋 Tasks",
    balance_btn: "💰 Balance",
    settings_btn: "⚙️ Settings",
    help_btn: "💬 Help",
    referral_btn: "👥 Referral",
    no_task: (avail: number, done: number) =>
      `😔 No tasks available right now.\n\n📊 Available: ${avail} | ✅ Completed: ${done}\n\nCheck back later.`,
    task_title: "📋 *Current Task*",
    task_link: "🔗 Link",
    task_expire: "⏰ Expires in",
    task_reward: "💰 Reward: 1 Coin",
    task_counter: (avail: number, done: number) => `📊 Available: ${avail} | ✅ Completed: ${done}`,
    start_task_btn: "✅ Start Task",
    skip_task_btn: "⏭️ Skip Task",
    next_task_btn: "⏭️ Next Task",
    task_skipped: "⏭️ Task skipped.",
    all_done: (done: number) => `✅ All tasks done! Total completed: ${done}\n\nWait for new tasks.`,
    balance_title: "💰 *Your Balance*",
    completed: "✅ Completed Tasks",
    skipped: "⏭️ Skipped",
    withdraw_btn: "💸 Withdraw",
    history_btn: "📜 History",
    back_btn: "🔙 Back",
    withdraw_ask_amount: (coins: number, minW: number, rate: number) =>
      `💸 Withdraw\n\nYour coins: ${coins}\nMinimum withdrawal: ${minW} coins\n💱 Rate: ${minW} coins = ₹${Math.round(minW / rate * 10) / 10} INR\n\nHow many coins to withdraw?`,
    withdraw_ask_whatsapp: "📱 Enter your WhatsApp number (numbers only, e.g. 918XXXXXXXXX):",
    withdraw_ask_name: "👤 Enter the Account Holder Name:",
    withdraw_ask_qr: "📷 Upload your Payment QR Code (send as image):",
    withdraw_insufficient: (coins: number, minW: number) =>
      `❌ Insufficient coins. You have ${coins} coins.\nMinimum ${minW} coins required.`,
    withdraw_invalid_amount: "❌ Please enter a valid number.",
    withdraw_invalid_phone: "❌ Invalid WhatsApp number (numbers only):",
    withdraw_invalid_name: "❌ Please enter a valid name:",
    withdraw_invalid_qr: "❌ Please send an image file (QR code photo):",
    withdraw_success: (amount: number, phone: string, name: string) =>
      `✅ Withdrawal request submitted!\n\n💰 Amount: ${amount} coins\n📱 WhatsApp: ${phone}\n👤 Name: ${name}\n\n⏳ You'll receive payment after approval.`,
    no_history: "📜 No withdrawal history.",
    history_title: "📜 *Withdrawal History*",
    settings_title: "⚙️ *Settings*",
    lang_btn: "🌐 Change Language",
    current_lang: "Current language: 🇬🇧 English",
    select_lang: "🌐 Select language:",
    lang_set: "✅ Language changed",
    help_text: (link: string) =>
      link
        ? `💬 *Help*\n\nContact support via the link below:`
        : `💬 *Help*\n\n📋 Tasks - View and complete tasks\n💰 Balance - View coins & withdraw\n⚙️ Settings - Change language`,
    help_btn_contact: "📩 Contact Support",
    task_complete: (coins: number, avail: number, done: number) =>
      `🎉 Task completed! +1 Coin!\n\n💰 Total coins: ${coins}\n📊 Available: ${avail} | ✅ Completed: ${done}`,
    min_time: "seconds left",
    withdraw_cancelled: "❌ Withdrawal cancelled.",
    withdraw_approved: (amount: number) => `✅ Your withdrawal of ${amount} coins has been approved!`,
    withdraw_rejected: "❌ Your withdrawal request was rejected.",
    cancel_btn: "❌ Cancel",
    referral_title: "👥 *Referral System*",
    referral_info: (code: string, link: string, total: number, earnings: number) =>
      `👥 *Your Referral Info*\n\n🔗 Referral Code: \`${code}\`\n📎 Referral Link:\n\`${link}\`\n\n👤 Total Referrals: ${total}\n💰 Referral Earnings: ${earnings} coins`,
    referral_disabled: "❌ Referral system is currently disabled.",
    referral_welcome: (bonus: number) => `🎁 Referral bonus: +${bonus} coins added!`,
    coins_added: (amount: number, reason: string) => `🎉 +${amount} coins added to your wallet!\n📝 Reason: ${reason}`,
    coins_deducted: (amount: number, reason: string) => `⚠️ ${amount} coins deducted from your wallet.\n📝 Reason: ${reason}`,
    my_id_btn: "🪪 My ID",
    my_id_text: (id: string) => `🪪 *Your User ID*\n\n\`${id}\`\n\nSend this ID to admin if needed.`,
  },
};

function t(userId: string) {
  if (isAdmin(userId)) return T.en;
  const lang = getUser(userId).language || "en";
  return T[lang];
}

function isAdmin(userId: string): boolean {
  return ADMIN_IDS.includes(userId);
}

function formatTimeLeft(ms: number): string {
  const totalSecs = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function persistentMenuKeyboard(userId: string) {
  const txt = t(userId);
  return {
    keyboard: [[{ text: txt.main_menu }]],
    resize_keyboard: true,
    persistent: true,
  };
}

function mainMenuKeyboard(userId: string) {
  const txt = t(userId);
  return {
    inline_keyboard: [
      [
        { text: txt.tasks_btn, callback_data: "menu_tasks" },
        { text: txt.balance_btn, callback_data: "menu_balance" },
      ],
      [
        { text: txt.settings_btn, callback_data: "menu_settings" },
        { text: txt.help_btn, callback_data: "menu_help" },
      ],
      [
        { text: txt.referral_btn, callback_data: "menu_referral" },
        { text: txt.my_id_btn, callback_data: "menu_myid" },
      ],
    ],
  };
}

function adminMenuKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "➕ Add Task", callback_data: "admin_addtask" },
        { text: "📋 Task List", callback_data: "admin_tasklist" },
      ],
      [
        { text: "👥 Users", callback_data: "admin_users" },
        { text: "📢 Broadcast", callback_data: "admin_broadcast" },
      ],
      [
        { text: "💸 Withdraw Queue", callback_data: "admin_withdrawqueue" },
        { text: "📊 Stats", callback_data: "admin_stats" },
      ],
      [
        { text: "💼 Manage User Wallet", callback_data: "admin_wallet" },
        { text: "📦 Bulk Wallet Control", callback_data: "admin_bulkwallet" },
      ],
      [
        { text: "⚙️ Settings", callback_data: "admin_settings" },
      ],
    ],
  };
}

const SETTING_META: Record<string, { label: string; unit: string; type: "number" | "text" }> = {
  taskDuration:     { label: "⏱️ Task Timer",          unit: "seconds", type: "number" },
  taskExpiry:       { label: "📅 Task Expiry",          unit: "hours",   type: "number" },
  referralBonus:    { label: "🎁 Referral Bonus",       unit: "coins",   type: "number" },
  perTaskCommission:{ label: "💹 Per Task Commission",  unit: "coins",   type: "number" },
  minWithdraw:      { label: "💸 Min Withdraw",         unit: "coins",   type: "number" },
  coinToMoneyRate:  { label: "💱 Coin Rate (INR)",      unit: "coins/₹1", type: "number" },
  supportLink:      { label: "🔗 Support Link",         unit: "",        type: "text" },
};

function currentSettingValue(key: string, cfg: ReturnType<typeof getAdminConfig>): string {
  const v = (cfg as Record<string, unknown>)[key];
  const meta = SETTING_META[key];
  if (v === undefined || v === null || v === "") return "Not set";
  return `${v}${meta.unit ? " " + meta.unit : ""}`;
}

async function showAdminSettingsMenu(chatId: number): Promise<void> {
  const cfg = getAdminConfig();
  const lines = Object.entries(SETTING_META)
    .map(([key, meta]) => `${meta.label}: *${currentSettingValue(key, cfg)}*`)
    .join("\n");

  const buttons = Object.entries(SETTING_META).map(([key, meta]) => [
    { text: `✏️ ${meta.label}`, callback_data: `admin_set_${key}` },
  ]);
  buttons.push([{ text: "🔙 Back", callback_data: "admin_back" }]);

  await bot!.sendMessage(
    chatId,
    `⚙️ *Current Settings*\n\n${lines}\n\nPress a button to change a setting:`,
    { parse_mode: "Markdown", reply_markup: { inline_keyboard: buttons } }
  );
}

async function sendOrEdit(
  chatId: number,
  userId: string,
  text: string,
  options: TelegramBot.SendMessageOptions
): Promise<number | null> {
  const user = getUser(userId);
  const existingMsgId = user.lastMessageId;

  if (existingMsgId) {
    try {
      await bot!.editMessageText(text, {
        chat_id: chatId,
        message_id: existingMsgId,
        parse_mode: options.parse_mode,
        reply_markup: options.reply_markup as TelegramBot.InlineKeyboardMarkup,
      });
      return existingMsgId;
    } catch (_) {
      bot!.deleteMessage(chatId, existingMsgId).catch(() => {});
    }
  }

  const msg = await bot!.sendMessage(chatId, text, options);
  updateUser(userId, { lastMessageId: msg.message_id });
  return msg.message_id;
}

async function showMainMenu(chatId: number, userId: string) {
  const txt = t(userId);
  const msgId = await sendOrEdit(chatId, userId, txt.main_menu, {
    reply_markup: mainMenuKeyboard(userId),
  });
  if (msgId) updateUser(userId, { lastMessageId: msgId });
}

async function showAdminMenu(chatId: number) {
  await bot!.sendMessage(chatId, "🔧 *Admin Panel*\n\nSelect a function:", {
    parse_mode: "Markdown",
    reply_markup: adminMenuKeyboard(),
  });
}

async function showTaskMenu(chatId: number, userId: string) {
  const txt = t(userId);
  const task = getCurrentTaskForUser(userId);
  const available = getAvailableTaskCount(userId);
  const done = getUser(userId).completedTasks.length;

  if (!task) {
    const msgId = await sendOrEdit(chatId, userId, txt.no_task(available, done), {
      reply_markup: { inline_keyboard: [[{ text: txt.main_menu, callback_data: "menu_main" }]] },
    });
    if (msgId) updateUser(userId, { lastMessageId: msgId });
    return;
  }

  const timeLeft = formatTimeLeft(task.expiresAt.getTime() - Date.now());
  const trackingUrl = `${BASE_URL}/task?taskId=${task.id}&userId=${userId}`;

  const text =
    `${txt.task_title}\n\n` +
    `${txt.task_link}: ${task.link}\n` +
    `${txt.task_expire}: ${timeLeft}\n` +
    `${txt.task_reward}\n\n` +
    `${txt.task_counter(available, done)}`;

  const msgId = await sendOrEdit(chatId, userId, text, {
    parse_mode: "Markdown",
    reply_markup: {
      inline_keyboard: [
        [{ text: txt.start_task_btn, url: trackingUrl }],
        [{ text: txt.skip_task_btn, callback_data: `skip_${task.id}_${userId}` }],
        [{ text: txt.back_btn, callback_data: "menu_main" }],
      ],
    },
  });
  if (msgId) updateUser(userId, { lastMessageId: msgId });
}

async function showBalanceMenu(chatId: number, userId: string) {
  const user = getUser(userId);
  const txt = t(userId);
  const cfg = getAdminConfig();
  const inrAmount = Math.round(cfg.minWithdraw / cfg.coinToMoneyRate * 10) / 10;

  const text =
    `${txt.balance_title}\n\n` +
    `💰 কয়েন: ${user.coins}\n` +
    `${txt.completed}: ${user.completedTasks.length}\n` +
    `${txt.skipped}: ${user.skippedTasks.length}\n\n` +
    `💱 রেট: ${cfg.minWithdraw} কয়েন = ₹${inrAmount} INR\n` +
    `📌 সর্বনিম্ন উইথড্র: ${cfg.minWithdraw} কয়েন`;

  const msgId = await sendOrEdit(chatId, userId, text, {
    parse_mode: "Markdown",
    reply_markup: {
      inline_keyboard: [
        [
          { text: txt.withdraw_btn, callback_data: "balance_withdraw" },
          { text: txt.history_btn, callback_data: "balance_history" },
        ],
        [{ text: txt.back_btn, callback_data: "menu_main" }],
      ],
    },
  });
  if (msgId) updateUser(userId, { lastMessageId: msgId });
}

async function showSettingsMenu(chatId: number, userId: string) {
  const user = getUser(userId);
  const txt = t(userId);
  const langDisplay = user.language === "bn" ? "🇧🇩 বাংলা" : "🇬🇧 English";

  const msgId = await sendOrEdit(
    chatId,
    userId,
    `${txt.settings_title}\n\n🌐 ভাষা / Language: ${langDisplay}`,
    {
      parse_mode: "Markdown",
      reply_markup: {
        inline_keyboard: [
          [{ text: txt.lang_btn, callback_data: "settings_lang" }],
          [{ text: txt.back_btn, callback_data: "menu_main" }],
        ],
      },
    }
  );
  if (msgId) updateUser(userId, { lastMessageId: msgId });
}

async function showReferralMenu(chatId: number, userId: string) {
  const txt = t(userId);
  const cfg = getAdminConfig();

  if (!cfg.referralEnabled) {
    const msgId = await sendOrEdit(chatId, userId, txt.referral_disabled, {
      reply_markup: { inline_keyboard: [[{ text: txt.back_btn, callback_data: "menu_main" }]] },
    });
    if (msgId) updateUser(userId, { lastMessageId: msgId });
    return;
  }

  const user = getUser(userId);
  const botUsername = bot ? (await bot.getMe().catch(() => null))?.username : null;
  const refLink = botUsername
    ? `https://t.me/${botUsername}?start=ref_${user.referralCode}`
    : `ref_${user.referralCode}`;

  const msgId = await sendOrEdit(
    chatId,
    userId,
    txt.referral_info(user.referralCode, refLink, user.totalReferrals, user.referralEarnings),
    {
      parse_mode: "Markdown",
      reply_markup: { inline_keyboard: [[{ text: txt.back_btn, callback_data: "menu_main" }]] },
    }
  );
  if (msgId) updateUser(userId, { lastMessageId: msgId });
}

async function showWithdrawHistory(chatId: number, userId: string) {
  const txt = t(userId);
  const all = getWithdrawals().filter((w) => w.userId === userId);

  let text = txt.no_history;
  if (all.length > 0) {
    const lines = all
      .slice(-10)
      .reverse()
      .map((w) => {
        const statusEmoji = w.status === "approved" ? "✅" : w.status === "rejected" ? "❌" : "⏳";
        return `${statusEmoji} ${w.amount} কয়েন | ${w.accountName}`;
      })
      .join("\n");
    text = `${txt.history_title}\n\n${lines}`;
  }

  const msgId = await sendOrEdit(chatId, userId, text, {
    parse_mode: "Markdown",
    reply_markup: { inline_keyboard: [[{ text: txt.back_btn, callback_data: "menu_balance" }]] },
  });
  if (msgId) updateUser(userId, { lastMessageId: msgId });
}

const pendingBroadcast: Record<string, boolean> = {};

interface BulkWalletState {
  step: "amount" | "reason" | "confirm";
  action: "add" | "deduct";
  amount?: number;
  reason?: string;
}
const pendingBulkWallet: Record<string, BulkWalletState> = {};

export function sendTaskCompletion(userId: string, coins: number): void {
  if (!bot) return;
  const chatId = parseInt(userId);
  const txt = t(userId);
  const available = getAvailableTaskCount(userId);
  const done = getUser(userId).completedTasks.length;

  const text = txt.task_complete(coins, available, done);
  const user = getUser(userId);
  const existingMsgId = user.lastMessageId;

  const sendNew = () => {
    bot!
      .sendMessage(chatId, text, {
        reply_markup: {
          inline_keyboard: [
            [
              { text: txt.main_menu, callback_data: "menu_main" },
              { text: txt.next_task_btn, callback_data: "menu_tasks" },
            ],
          ],
        },
      })
      .then((msg) => updateUser(userId, { lastMessageId: msg.message_id }))
      .catch(() => {});
  };

  if (existingMsgId) {
    bot
      .editMessageText(text, {
        chat_id: chatId,
        message_id: existingMsgId,
        reply_markup: {
          inline_keyboard: [
            [
              { text: txt.main_menu, callback_data: "menu_main" },
              { text: txt.next_task_btn, callback_data: "menu_tasks" },
            ],
          ],
        },
      })
      .catch(() => sendNew());
  } else {
    sendNew();
  }
}

export function initBot(token: string, baseUrl: string): void {
  BASE_URL = baseUrl;
  bot = new TelegramBot(token, { polling: true });

  logger.info("Telegram bot started");

  bot.setMyCommands([
    { command: "start", description: "Start the bot" },
    { command: "menu", description: "Open Main Menu" },
  ]).catch(() => {});

  bot.onText(/\/start(.*)/, async (msg, match) => {
    const userId = String(msg.from?.id);
    const name = msg.from?.first_name || "User";
    const chatId = msg.chat.id;
    const param = (match?.[1] || "").trim();

    getUser(userId);
    updateUser(userId, { accountName: getUser(userId).accountName || name });

    if (param.startsWith("ref_")) {
      const refCode = param.replace("ref_", "");
      const referrerId = getUserByReferralCode(refCode);
      const cfg = getAdminConfig();

      if (referrerId && referrerId !== userId && cfg.referralEnabled) {
        const referredUser = getUser(userId);
        if (!referredUser.referredBy) {
          updateUser(userId, { referredBy: referrerId });
          const referrer = getUser(referrerId);
          const bonus = cfg.referralBonus;
          updateUser(referrerId, {
            coins: referrer.coins + bonus,
            totalReferrals: referrer.totalReferrals + 1,
            referralEarnings: referrer.referralEarnings + bonus,
          });
          const refTxt = t(referrerId);
          bot!.sendMessage(referrerId, refTxt.referral_welcome(bonus)).catch(() => {});
        }
      }
    }

    const txt = t(userId);
    await bot!.sendMessage(chatId, txt.welcome(name), {
      parse_mode: "Markdown",
      reply_markup: persistentMenuKeyboard(userId),
    });
    const msg2 = await bot!.sendMessage(chatId, txt.main_menu, {
      reply_markup: mainMenuKeyboard(userId),
    });
    updateUser(userId, { lastMessageId: msg2.message_id });
  });

  bot.onText(/\/admin/, async (msg) => {
    const userId = String(msg.from?.id);
    if (!isAdmin(userId)) return;
    await showAdminMenu(msg.chat.id);
  });

  bot.onText(/\/menu/, async (msg) => {
    const userId = String(msg.from?.id);
    const chatId = msg.chat.id;
    await bot!.sendMessage(chatId, t(userId).main_menu, {
      reply_markup: persistentMenuKeyboard(userId),
    });
    await showMainMenu(chatId, userId);
  });

  bot.on("callback_query", async (query) => {
    const data = query.data || "";
    const chatId = query.message?.chat.id;
    const msgId = query.message?.message_id;
    if (!chatId) return;

    const userId = String(query.from.id);
    await bot!.answerCallbackQuery(query.id);

    if (msgId) updateUser(userId, { lastMessageId: msgId });

    if (data === "menu_back" || data === "menu_main") {
      await showMainMenu(chatId, userId);
      return;
    }
    if (data === "menu_tasks") {
      await showTaskMenu(chatId, userId);
      return;
    }
    if (data === "menu_balance") {
      await showBalanceMenu(chatId, userId);
      return;
    }
    if (data === "menu_settings") {
      await showSettingsMenu(chatId, userId);
      return;
    }
    if (data === "menu_referral") {
      await showReferralMenu(chatId, userId);
      return;
    }

    if (data === "menu_myid") {
      const txt = t(userId);
      const newMsgId = await sendOrEdit(chatId, userId, txt.my_id_text(userId), {
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: [[{ text: txt.back_btn, callback_data: "menu_main" }]] },
      });
      if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
      return;
    }

    if (data === "menu_help") {
      const txt = t(userId);
      const cfg = getAdminConfig();
      const helpText = txt.help_text(cfg.supportLink);
      const helpKeyboard: TelegramBot.InlineKeyboardButton[][] = [];
      if (cfg.supportLink) {
        helpKeyboard.push([{ text: txt.help_btn_contact, url: cfg.supportLink }]);
      }
      helpKeyboard.push([{ text: txt.back_btn, callback_data: "menu_main" }]);
      const newMsgId = await sendOrEdit(chatId, userId, helpText, {
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: helpKeyboard },
      });
      if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
      return;
    }

    if (data.startsWith("skip_")) {
      const parts = data.split("_");
      const taskId = parts[1];
      const targetUserId = parts[2];
      const user = getUser(targetUserId);

      if (!user.skippedTasks.includes(taskId)) {
        updateUser(targetUserId, {
          skippedTasks: [...user.skippedTasks, taskId],
          currentTaskIndex: user.currentTaskIndex + 1,
        });
      }

      if (msgId) updateUser(targetUserId, { lastMessageId: msgId });
      await showTaskMenu(chatId, targetUserId);
      return;
    }

    if (data === "balance_withdraw") {
      const user = getUser(userId);
      const txt = t(userId);
      const cfg = getAdminConfig();
      if (user.coins < cfg.minWithdraw) {
        const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_insufficient(user.coins, cfg.minWithdraw), {
          reply_markup: { inline_keyboard: [[{ text: txt.back_btn, callback_data: "menu_balance" }]] },
        });
        if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
        return;
      }
      setPendingWithdraw(userId, "amount");
      const newMsgId = await sendOrEdit(
        chatId,
        userId,
        txt.withdraw_ask_amount(user.coins, cfg.minWithdraw, cfg.coinToMoneyRate),
        {
          reply_markup: {
            inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
          },
        }
      );
      if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
      return;
    }

    if (data === "withdraw_cancel") {
      clearPendingWithdraw(userId);
      const txt = t(userId);
      const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_cancelled, {
        reply_markup: { inline_keyboard: [[{ text: txt.back_btn, callback_data: "menu_balance" }]] },
      });
      if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
      return;
    }

    if (data === "balance_history") {
      await showWithdrawHistory(chatId, userId);
      return;
    }

    if (data === "settings_lang" || data === "admin_lang") {
      const newMsgId = await sendOrEdit(chatId, userId, "🌐 ভাষা / Language:", {
        reply_markup: {
          inline_keyboard: [
            [
              { text: "🇧🇩 বাংলা", callback_data: "lang_bn" },
              { text: "🇬🇧 English", callback_data: "lang_en" },
            ],
            [{ text: "🔙 Back", callback_data: data === "admin_lang" ? "admin_back" : "menu_settings" }],
          ],
        },
      });
      if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
      return;
    }

    if (data === "lang_bn" || data === "lang_en") {
      const lang = data === "lang_bn" ? "bn" : "en";
      updateUser(userId, { language: lang });
      const txt = t(userId);
      const newMsgId = await sendOrEdit(
        chatId,
        userId,
        `${txt.lang_set} ${lang === "bn" ? "🇧🇩 বাংলা" : "🇬🇧 English"}`,
        {
          reply_markup: { inline_keyboard: [[{ text: txt.back_btn, callback_data: "menu_settings" }]] },
        }
      );
      if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
      return;
    }

    if (data === "admin_addtask") {
      if (!isAdmin(userId)) return;
      setPendingTaskInput(userId);
      await bot!.sendMessage(chatId, "➕ *Add New Task*\n\nSend the task URL:", {
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
      });
      return;
    }

    if (data === "admin_tasklist") {
      if (!isAdmin(userId)) return;
      const activeTasks = getActiveTasks();
      if (activeTasks.length === 0) {
        await bot!.sendMessage(chatId, "📋 No active tasks.", {
          reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] },
        });
        return;
      }

      const buttons = activeTasks.map((task) => [
        {
          text: `🗑️ ${task.id} | ${task.link.substring(0, 25)}...`,
          callback_data: `admin_deltask_${task.id}`,
        },
      ]);
      buttons.push([{ text: "🔙 Back", callback_data: "admin_back" }]);

      const text = activeTasks
        .map(
          (t, i) =>
            `${i + 1}. \`${t.id}\`\n🔗 ${t.link}\n⏰ ${formatTimeLeft(t.expiresAt.getTime() - Date.now())} left`
        )
        .join("\n\n");

      await bot!.sendMessage(chatId, `📋 *Active Tasks*\n\n${text}`, {
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: buttons },
      });
      return;
    }

    if (data.startsWith("admin_deltask_")) {
      if (!isAdmin(userId)) return;
      const taskId = data.replace("admin_deltask_", "");
      const deleted = deleteTask(taskId);
      await bot!.sendMessage(
        chatId,
        deleted ? `✅ Task \`${taskId}\` deleted.` : "❌ Task not found.",
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              [{ text: "📋 Task List", callback_data: "admin_tasklist" }],
              [{ text: "🔙 Back", callback_data: "admin_back" }],
            ],
          },
        }
      );
      return;
    }

    if (data === "admin_users") {
      if (!isAdmin(userId)) return;
      const allUsers = getAllUsers();
      const userIds = Object.keys(allUsers);
      const totalCoins = userIds.reduce((sum, id) => sum + allUsers[id].coins, 0);
      const totalCompleted = userIds.reduce((sum, id) => sum + allUsers[id].completedTasks.length, 0);

      await bot!.sendMessage(
        chatId,
        `👥 *User Statistics*\n\n👤 Total: ${userIds.length}\n💰 Total Coins: ${totalCoins}\n✅ Total Completed: ${totalCompleted}\n\nTop 5 Users:\n${userIds
          .sort((a, b) => allUsers[b].coins - allUsers[a].coins)
          .slice(0, 5)
          .map((id, i) => `${i + 1}. \`${id}\`: ${allUsers[id].coins} coins`)
          .join("\n")}`,
        {
          parse_mode: "Markdown",
          reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] },
        }
      );
      return;
    }

    if (data === "admin_broadcast") {
      if (!isAdmin(userId)) return;
      pendingBroadcast[userId] = true;
      await bot!.sendMessage(chatId, "📢 *Broadcast Message*\n\nType your message to send to ALL users:", {
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
      });
      return;
    }

    if (data === "admin_withdrawqueue") {
      if (!isAdmin(userId)) return;
      const pending = getWithdrawals("pending");

      if (pending.length === 0) {
        await bot!.sendMessage(chatId, "💸 No pending withdrawals.", {
          reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] },
        });
        return;
      }

      for (const wr of pending.slice(0, 5)) {
        const wdText =
          `💸 *Withdrawal Request*\n\n` +
          `🆔 \`${wr.id}\`\n` +
          `👤 Name: ${wr.userName}\n` +
          `🔢 User ID: \`${wr.userId}\`\n` +
          `💰 Amount: ${wr.amount} coins\n` +
          `📱 WhatsApp: ${wr.whatsapp}\n` +
          `🏷️ Account: ${wr.accountName}`;

        if (wr.qrFileId) {
          await bot!.sendPhoto(chatId, wr.qrFileId, {
            caption: wdText,
            parse_mode: "Markdown",
            reply_markup: {
              inline_keyboard: [
                [
                  { text: "✅ Approve", callback_data: `admin_approve_${wr.id}` },
                  { text: "❌ Reject", callback_data: `admin_reject_${wr.id}` },
                ],
              ],
            },
          });
        } else {
          await bot!.sendMessage(chatId, wdText, {
            parse_mode: "Markdown",
            reply_markup: {
              inline_keyboard: [
                [
                  { text: "✅ Approve", callback_data: `admin_approve_${wr.id}` },
                  { text: "❌ Reject", callback_data: `admin_reject_${wr.id}` },
                ],
              ],
            },
          });
        }
      }
      await bot!.sendMessage(chatId, `Total Pending: ${pending.length}`, {
        reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] },
      });
      return;
    }

    if (data.startsWith("admin_approve_")) {
      if (!isAdmin(userId)) return;
      const wdId = data.replace("admin_approve_", "");
      const wr = getWithdrawalById(wdId);
      if (!wr) return;
      updateWithdrawal(wdId, "approved");
      const targetUser = getUser(wr.userId);
      updateUser(wr.userId, { coins: Math.max(0, targetUser.coins - wr.amount) });
      await bot!.sendMessage(chatId, `✅ Withdrawal \`${wdId}\` approved.`, { parse_mode: "Markdown" });
      const targetTxt = T[getUser(wr.userId).language || "en"];
      bot!.sendMessage(wr.userId, targetTxt.withdraw_approved(wr.amount)).catch(() => {});
      return;
    }

    if (data.startsWith("admin_reject_")) {
      if (!isAdmin(userId)) return;
      const wdId = data.replace("admin_reject_", "");
      const wr = getWithdrawalById(wdId);
      if (!wr) return;
      updateWithdrawal(wdId, "rejected");
      await bot!.sendMessage(chatId, `❌ Withdrawal \`${wdId}\` rejected.`, { parse_mode: "Markdown" });
      const targetTxt = T[getUser(wr.userId).language || "en"];
      bot!.sendMessage(wr.userId, targetTxt.withdraw_rejected).catch(() => {});
      return;
    }

    if (data === "admin_stats") {
      if (!isAdmin(userId)) return;
      const allU = getAllUsers();
      const allW = getWithdrawals();
      const activeTasks = getActiveTasks();
      const pendingWd = allW.filter((w) => w.status === "pending").length;
      const approvedWd = allW.filter((w) => w.status === "approved").length;

      await bot!.sendMessage(
        chatId,
        `📊 *System Stats*\n\n👥 Users: ${Object.keys(allU).length}\n📋 Active Tasks: ${activeTasks.length}\n💸 Pending Withdrawals: ${pendingWd}\n✅ Approved: ${approvedWd}\n💰 Total Coins: ${Object.values(allU).reduce((s, u) => s + u.coins, 0)}`,
        {
          parse_mode: "Markdown",
          reply_markup: { inline_keyboard: [[{ text: "🔙 Back", callback_data: "admin_back" }]] },
        }
      );
      return;
    }

    if (data === "admin_settings") {
      if (!isAdmin(userId)) return;
      await showAdminSettingsMenu(chatId);
      return;
    }

    if (data.startsWith("admin_set_")) {
      if (!isAdmin(userId)) return;
      const key = data.replace("admin_set_", "");
      if (!SETTING_META[key]) return;
      const cfg = getAdminConfig();
      const meta = SETTING_META[key];
      const currentVal = currentSettingValue(key, cfg);
      setPendingSettingInput(userId, key);
      await bot!.sendMessage(
        chatId,
        `✏️ *Edit: ${meta.label}*\n\n📌 Current value: *${currentVal}*\n\nEnter new value${meta.unit ? ` (${meta.unit})` : ""}:`,
        {
          parse_mode: "Markdown",
          reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
        }
      );
      return;
    }

    // ── Admin Wallet Control ──
    if (data === "admin_wallet") {
      if (!isAdmin(userId)) return;
      setPendingWalletInput(userId, "userId");
      await bot!.sendMessage(
        chatId,
        `💼 *Manage User Wallet*\n\nEnter the *User ID* of the user whose wallet you want to modify:\n\n(Find User IDs in the 👥 Users menu)`,
        {
          parse_mode: "Markdown",
          reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
        }
      );
      return;
    }

    if (data.startsWith("admin_wallet_add_") || data.startsWith("admin_wallet_deduct_")) {
      if (!isAdmin(userId)) return;
      const isAdd = data.startsWith("admin_wallet_add_");
      const targetId = data.replace(isAdd ? "admin_wallet_add_" : "admin_wallet_deduct_", "");
      const action = isAdd ? "add" : "deduct";
      const targetUser = getUser(targetId);
      setPendingWalletInput(userId, "amount", { targetUserId: targetId, action });
      await bot!.sendMessage(
        chatId,
        `${isAdd ? "➕" : "➖"} *${isAdd ? "Add Coins" : "Deduct Coins"}*\n\n👤 User: \`${targetId}\`\n💰 Current Balance: ${targetUser.coins} coins\n\nEnter amount of coins to ${isAdd ? "add" : "deduct"}:`,
        {
          parse_mode: "Markdown",
          reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
        }
      );
      return;
    }

    // ── Bulk Wallet Control ──
    if (data === "admin_bulkwallet") {
      if (!isAdmin(userId)) return;
      await bot!.sendMessage(
        chatId,
        `📦 *Bulk Wallet Control*\n\nThis will apply coins to ALL users in the database.\n\nChoose an action:`,
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              [
                { text: "➕ Add Coins to ALL", callback_data: "admin_bulk_add" },
                { text: "➖ Deduct from ALL", callback_data: "admin_bulk_deduct" },
              ],
              [{ text: "🔙 Back", callback_data: "admin_back" }],
            ],
          },
        }
      );
      return;
    }

    if (data === "admin_bulk_add" || data === "admin_bulk_deduct") {
      if (!isAdmin(userId)) return;
      const action = data === "admin_bulk_add" ? "add" : "deduct";
      const allUsers = getAllUsers();
      const userCount = Object.keys(allUsers).length;
      pendingBulkWallet[userId] = { step: "amount", action };
      await bot!.sendMessage(
        chatId,
        `${action === "add" ? "➕" : "➖"} *Bulk ${action === "add" ? "Add" : "Deduct"} Coins*\n\n👥 Total users: ${userCount}\n\nEnter the number of coins to ${action === "add" ? "add to" : "deduct from"} each user:`,
        {
          parse_mode: "Markdown",
          reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
        }
      );
      return;
    }

    if (data === "admin_bulk_confirm") {
      if (!isAdmin(userId)) return;
      const state = pendingBulkWallet[userId];
      if (!state || !state.amount || !state.reason) return;

      const allUsersMap = getAllUsers();
      const allUsers = Object.values(allUsersMap);
      let successCount = 0;
      for (const u of allUsers) {
        const current = u.coins;
        const newCoins = state.action === "add"
          ? current + state.amount
          : Math.max(0, current - state.amount);
        updateUser(u.id, { coins: newCoins });

        if (bot) {
          const userTxt = t(u.id);
          const notifText = state.action === "add"
            ? userTxt.coins_added(state.amount, state.reason)
            : userTxt.coins_deducted(state.amount, state.reason);
          bot.sendMessage(parseInt(u.id), notifText).catch(() => {});
        }
        successCount++;
      }

      delete pendingBulkWallet[userId];
      await bot!.sendMessage(
        chatId,
        `✅ *Bulk Action Complete!*\n\n📦 Action: ${state.action === "add" ? "➕ Added" : "➖ Deducted"} *${state.amount} coins*\n👥 Applied to: ${successCount} users\n📝 Reason: ${state.reason}\n\n✉️ Notification sent to all users.`,
        {
          parse_mode: "Markdown",
          reply_markup: {
            inline_keyboard: [
              [{ text: "📦 Bulk Again", callback_data: "admin_bulkwallet" }],
              [{ text: "🔙 Admin Menu", callback_data: "admin_back" }],
            ],
          },
        }
      );
      return;
    }

    if (data === "admin_bulk_cancel") {
      if (!isAdmin(userId)) return;
      delete pendingBulkWallet[userId];
      await bot!.sendMessage(chatId, "❌ Bulk action cancelled.", {
        reply_markup: { inline_keyboard: [[{ text: "🔙 Admin Menu", callback_data: "admin_back" }]] },
      });
      return;
    }

    if (data === "admin_back") {
      if (!isAdmin(userId)) return;
      await showAdminMenu(chatId);
      return;
    }

    if (data === "admin_cancel") {
      clearPendingTaskInput(userId);
      clearPendingSettingInput(userId);
      clearPendingWalletInput(userId);
      delete pendingBroadcast[userId];
      delete pendingBulkWallet[userId];
      clearPendingWithdraw(userId);
      await bot!.sendMessage(chatId, isAdmin(userId) ? "❌ Cancelled." : "❌ বাতিল করা হয়েছে।");
      if (isAdmin(userId)) await showAdminMenu(chatId);
      else await showMainMenu(chatId, userId);
      return;
    }
  });

  bot.on("message", async (msg) => {
    const userId = String(msg.from?.id);
    const chatId = msg.chat.id;
    const text = msg.text || "";

    if (text.startsWith("/")) return;

    const txt = t(userId);

    if (text === T.en.main_menu || text === T.bn.main_menu) {
      await showMainMenu(chatId, userId);
      return;
    }

    // ── Withdraw multi-step flow ──
    const withdrawState = getPendingWithdraw(userId);
    if (withdrawState) {
      const cfg = getAdminConfig();

      if (withdrawState.step === "amount") {
        const amount = parseInt(text.trim());
        const user = getUser(userId);

        if (isNaN(amount) || amount <= 0) {
          const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_invalid_amount, {
            reply_markup: {
              inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
            },
          });
          if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
          return;
        }
        if (amount < cfg.minWithdraw || amount > user.coins) {
          const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_insufficient(user.coins, cfg.minWithdraw), {
            reply_markup: {
              inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
            },
          });
          if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
          return;
        }
        setPendingWithdraw(userId, "whatsapp", { amount });
        const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_ask_whatsapp, {
          reply_markup: {
            inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
          },
        });
        if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
        return;
      }

      if (withdrawState.step === "whatsapp") {
        const phone = text.trim().replace(/\D/g, "");
        if (!phone || phone.length < 7 || phone.length > 15) {
          const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_invalid_phone, {
            reply_markup: {
              inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
            },
          });
          if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
          return;
        }
        setPendingWithdraw(userId, "name", { amount: withdrawState.amount, whatsapp: phone });
        const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_ask_name, {
          reply_markup: {
            inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
          },
        });
        if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
        return;
      }

      if (withdrawState.step === "name") {
        const name = text.trim();
        if (!name || name.length < 2) {
          const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_invalid_name, {
            reply_markup: {
              inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
            },
          });
          if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
          return;
        }
        setPendingWithdraw(userId, "qr", {
          amount: withdrawState.amount,
          whatsapp: withdrawState.whatsapp,
          name,
        });
        const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_ask_qr, {
          reply_markup: {
            inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
          },
        });
        if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
        return;
      }

      if (withdrawState.step === "qr") {
        // user sent text instead of photo
        if (!msg.photo || msg.photo.length === 0) {
          const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_invalid_qr, {
            reply_markup: {
              inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
            },
          });
          if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
          return;
        }
      }
    }

    // ── QR photo handler (called separately below via photo event) ──
    // Admin wallet input ──
    if (isAdmin(userId)) {
      const walletState = getPendingWalletInput(userId);

      if (walletState) {
        if (walletState.step === "userId") {
          const targetId = text.trim();
          const allUsers = getAllUsers();
          if (!allUsers[targetId]) {
            await bot!.sendMessage(
              chatId,
              `❌ User \`${targetId}\` not found.\n\nPlease enter a valid User ID:`,
              {
                parse_mode: "Markdown",
                reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
              }
            );
            return;
          }
          const targetUser = getUser(targetId);
          clearPendingWalletInput(userId);
          await bot!.sendMessage(
            chatId,
            `👤 *User Info*\n\n🔢 ID: \`${targetId}\`\n💰 Coins: ${targetUser.coins}\n✅ Completed Tasks: ${targetUser.completedTasks.length}\n\nChoose an action:`,
            {
              parse_mode: "Markdown",
              reply_markup: {
                inline_keyboard: [
                  [
                    { text: "➕ Add Coins", callback_data: `admin_wallet_add_${targetId}` },
                    { text: "➖ Deduct Coins", callback_data: `admin_wallet_deduct_${targetId}` },
                  ],
                  [{ text: "❌ Cancel", callback_data: "admin_cancel" }],
                ],
              },
            }
          );
          return;
        }

        if (walletState.step === "amount") {
          const amount = parseInt(text.trim());
          if (isNaN(amount) || amount <= 0) {
            await bot!.sendMessage(chatId, "❌ Please enter a valid amount:", {
              reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
            });
            return;
          }
          setPendingWalletInput(userId, "reason", {
            targetUserId: walletState.targetUserId,
            action: walletState.action,
            amount,
          });
          await bot!.sendMessage(chatId, `📝 Enter reason / note for this action:`, {
            reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
          });
          return;
        }

        if (walletState.step === "reason") {
          const reason = text.trim();
          const { targetUserId, action, amount } = walletState;
          if (!targetUserId || !action || !amount) {
            clearPendingWalletInput(userId);
            await bot!.sendMessage(chatId, "❌ Something went wrong. Please try again.");
            return;
          }

          const targetUser = getUser(targetUserId);
          let newCoins: number;

          if (action === "add") {
            newCoins = targetUser.coins + amount;
          } else {
            newCoins = Math.max(0, targetUser.coins - amount);
          }

          updateUser(targetUserId, { coins: newCoins });
          clearPendingWalletInput(userId);

          const actionEmoji = action === "add" ? "➕" : "➖";
          await bot!.sendMessage(
            chatId,
            `✅ *Wallet Updated Successfully!*\n\n${actionEmoji} ${action === "add" ? "Added" : "Deducted"}: ${amount} coins\n👤 User: \`${targetUserId}\`\n💰 Previous Balance: ${targetUser.coins} coins\n💰 New Balance: ${newCoins} coins\n📝 Reason: ${reason}`,
            {
              parse_mode: "Markdown",
              reply_markup: {
                inline_keyboard: [
                  [{ text: "💼 Manage Another User", callback_data: "admin_wallet" }],
                  [{ text: "🔙 Admin Menu", callback_data: "admin_back" }],
                ],
              },
            }
          );

          const userTxt = T[getUser(targetUserId).language || "en"];
          const notifyMsg = action === "add"
            ? userTxt.coins_added(amount, reason)
            : userTxt.coins_deducted(amount, reason);
          bot!.sendMessage(targetUserId, notifyMsg).catch(() => {});
          return;
        }
      }

      // ── Bulk Wallet input ──
      const bulkState = pendingBulkWallet[userId];
      if (bulkState) {
        if (bulkState.step === "amount") {
          const amount = parseInt(text.trim());
          if (isNaN(amount) || amount <= 0) {
            await bot!.sendMessage(chatId, "❌ Please enter a valid amount:", {
              reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
            });
            return;
          }
          pendingBulkWallet[userId] = { ...bulkState, step: "reason", amount };
          await bot!.sendMessage(chatId, `📝 Enter reason / note for this bulk action:`, {
            reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
          });
          return;
        }

        if (bulkState.step === "reason") {
          const reason = text.trim();
          if (!reason) {
            await bot!.sendMessage(chatId, "❌ Please enter a reason:", {
              reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
            });
            return;
          }
          const userCount = Object.keys(getAllUsers()).length;
          pendingBulkWallet[userId] = { ...bulkState, step: "confirm", reason };
          await bot!.sendMessage(
            chatId,
            `⚠️ *Confirm Bulk Action*\n\n📦 Action: ${bulkState.action === "add" ? "➕ Add" : "➖ Deduct"} *${bulkState.amount} coins*\n👥 Affected users: ${userCount}\n📝 Reason: ${reason}\n\nAre you sure? This cannot be undone.`,
            {
              parse_mode: "Markdown",
              reply_markup: {
                inline_keyboard: [
                  [
                    { text: "✅ Yes, Apply to ALL", callback_data: "admin_bulk_confirm" },
                    { text: "❌ Cancel", callback_data: "admin_bulk_cancel" },
                  ],
                ],
              },
            }
          );
          return;
        }
      }
    }

    // ── Admin setting input ──
    if (isAdmin(userId) && getPendingSettingInput(userId)) {
      const key = getPendingSettingInput(userId)!;
      const meta = SETTING_META[key];
      clearPendingSettingInput(userId);

      if (meta.type === "number") {
        const num = parseFloat(text.trim());
        if (isNaN(num) || num < 0) {
          await bot!.sendMessage(chatId, "❌ Please enter a valid number.", {
            reply_markup: { inline_keyboard: [[{ text: "🔙 Settings", callback_data: "admin_settings" }]] },
          });
          return;
        }
        updateAdminConfig({ [key]: num } as Parameters<typeof updateAdminConfig>[0]);
        await bot!.sendMessage(
          chatId,
          `✅ *${meta.label}* updated!\n\n📌 New value: *${num}${meta.unit ? " " + meta.unit : ""}*`,
          {
            parse_mode: "Markdown",
            reply_markup: {
              inline_keyboard: [
                [{ text: "⚙️ Settings Menu", callback_data: "admin_settings" }],
                [{ text: "🔙 Admin Menu", callback_data: "admin_back" }],
              ],
            },
          }
        );
      } else {
        const val = text.trim();
        updateAdminConfig({ [key]: val } as Parameters<typeof updateAdminConfig>[0]);
        await bot!.sendMessage(
          chatId,
          `✅ *${meta.label}* updated!\n\n📌 New value: ${val || "(empty)"}`,
          {
            parse_mode: "Markdown",
            reply_markup: {
              inline_keyboard: [
                [{ text: "⚙️ Settings Menu", callback_data: "admin_settings" }],
                [{ text: "🔙 Admin Menu", callback_data: "admin_back" }],
              ],
            },
          }
        );
      }
      return;
    }

    if (isAdmin(userId) && isPendingTaskInput(userId)) {
      const urlRegex = /https?:\/\/[^\s]+/g;
      const urls = text.match(urlRegex);
      if (urls && urls.length > 0) {
        const link = urls[0];
        const task = addTask(link);
        clearPendingTaskInput(userId);
        const cfg = getAdminConfig();
        logger.info({ taskId: task.id, link }, "New task added by admin");
        await bot!.sendMessage(
          chatId,
          `✅ *New Task Added!*\n\n🆔 \`${task.id}\`\n🔗 ${link}\n⏰ Expires in: ${cfg.taskExpiry} hours`,
          {
            parse_mode: "Markdown",
            reply_markup: {
              inline_keyboard: [
                [{ text: "➕ Add Another Task", callback_data: "admin_addtask" }],
                [{ text: "🔙 Admin Menu", callback_data: "admin_back" }],
              ],
            },
          }
        );
        return;
      } else {
        await bot!.sendMessage(chatId, "❌ No URL found. Please start with http or https:", {
          reply_markup: { inline_keyboard: [[{ text: "❌ Cancel", callback_data: "admin_cancel" }]] },
        });
        return;
      }
    }

    if (isAdmin(userId) && pendingBroadcast[userId]) {
      delete pendingBroadcast[userId];
      const allUserIds = Object.keys(getAllUsers());
      let sent = 0;
      for (const uid of allUserIds) {
        try {
          await bot!.sendMessage(uid, `📢 *বার্তা:*\n\n${text}`, { parse_mode: "Markdown" });
          sent++;
        } catch (_) {}
      }
      await bot!.sendMessage(chatId, `✅ ব্রডকাস্ট সম্পন্ন। ${sent}/${allUserIds.length} জনকে পাঠানো হয়েছে।`, {
        reply_markup: { inline_keyboard: [[{ text: "🔙 Admin মেনু", callback_data: "admin_back" }]] },
      });
      return;
    }

    if (isAdmin(userId)) {
      const urlRegex = /https?:\/\/[^\s]+/g;
      const urls = text.match(urlRegex);
      if (urls && urls.length > 0) {
        const link = urls[0];
        const task = addTask(link);
        logger.info({ taskId: task.id, link }, "Task added by admin shortcut");
        await bot!.sendMessage(chatId, `✅ টাস্ক যোগ হয়েছে!\n🆔 \`${task.id}\``, { parse_mode: "Markdown" });
      }
    }
  });

  // ── Photo handler for QR code upload ──
  bot.on("photo", async (msg) => {
    const userId = String(msg.from?.id);
    const chatId = msg.chat.id;
    const txt = t(userId);

    const withdrawState = getPendingWithdraw(userId);
    if (!withdrawState || withdrawState.step !== "qr") return;

    const photos = msg.photo;
    if (!photos || photos.length === 0) {
      const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_invalid_qr, {
        reply_markup: {
          inline_keyboard: [[{ text: txt.cancel_btn, callback_data: "withdraw_cancel" }]],
        },
      });
      if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });
      return;
    }

    const largestPhoto = photos[photos.length - 1];
    const qrFileId = largestPhoto.file_id;
    const amount = withdrawState.amount!;
    const phone = withdrawState.whatsapp!;
    const accountName = withdrawState.name!;
    const userName = msg.from?.first_name || userId;

    updateUser(userId, { whatsapp: phone, accountName, qrFileId });
    const wr = addWithdrawal(userId, userName, amount, phone, accountName, qrFileId);
    clearPendingWithdraw(userId);

    const newMsgId = await sendOrEdit(chatId, userId, txt.withdraw_success(amount, phone, accountName), {
      reply_markup: { inline_keyboard: [[{ text: txt.back_btn, callback_data: "menu_balance" }]] },
    });
    if (newMsgId) updateUser(userId, { lastMessageId: newMsgId });

    const cfg = getAdminConfig();
    const inrAmount = Math.round((amount / cfg.coinToMoneyRate) * 100) / 100;
    const userAfter = getUser(userId);

    const adminCaption =
      `💸 *নতুন উইথড্র অনুরোধ*\n\n` +
      `🆔 ID: \`${wr.id}\`\n` +
      `👤 নাম: ${userName}\n` +
      `🔢 User ID: \`${userId}\`\n` +
      `🪙 কয়েন: ${amount}\n` +
      `💵 পরিমাণ: ₹${inrAmount} INR\n` +
      `💰 বর্তমান ব্যালেন্স: ${userAfter.coins} কয়েন\n` +
      `📱 WhatsApp: ${phone}\n` +
      `🏷️ অ্যাকাউন্ট: ${accountName}`;

    for (const adminId of ADMIN_IDS) {
      bot!.sendPhoto(adminId, qrFileId, {
        caption: adminCaption,
        parse_mode: "Markdown",
      }).catch(() => {});
    }
  });

  bot.on("polling_error", (err) => {
    logger.error({ err: err.message }, "Bot polling error");
  });

  process.on("unhandledRejection", (reason) => {
    logger.warn({ reason: String(reason) }, "Unhandled rejection");
  });

  process.on("uncaughtException", (err) => {
    logger.error({ err: err.message }, "Uncaught exception");
  });
}
