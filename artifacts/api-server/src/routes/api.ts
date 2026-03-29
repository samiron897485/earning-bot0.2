import { Router, type IRouter, type Request, type Response } from "express";
import {
  getUser,
  getTaskById,
  updateUser,
  getCurrentTaskForUser,
  getActiveTasks,
  addTask,
  deleteTask,
  getAllUsers,
  addWithdrawal,
  getWithdrawals,
  updateWithdrawal,
  getWithdrawalById,
  getAdminConfig,
  updateAdminConfig,
  getAvailableTaskCount,
} from "../db/mockDb.js";
import { sendTaskCompletion } from "../bot/bot.js";
import { bot } from "../bot/bot.js";

const router: IRouter = Router();

router.get("/config", (_req: Request, res: Response) => {
  const cfg = getAdminConfig();
  res.json({
    success: true,
    taskDuration: cfg.taskDuration,
    taskExpiry: cfg.taskExpiry,
    minWithdraw: cfg.minWithdraw,
    coinToMoneyRate: cfg.coinToMoneyRate,
  });
});

router.get("/admin/config", (_req: Request, res: Response) => {
  res.json({ success: true, config: getAdminConfig() });
});

router.post("/admin/config", (req: Request, res: Response) => {
  const data = req.body;
  const allowed = [
    "minWithdraw", "coinToMoneyRate", "taskDuration", "taskExpiry",
    "referralEnabled", "referralBonus", "perTaskCommission",
    "lifetimeCommission", "supportLink", "defaultLanguage",
  ];
  const update: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in data) update[key] = data[key];
  }
  updateAdminConfig(update as Parameters<typeof updateAdminConfig>[0]);
  req.log.info({ update }, "Admin config updated");
  res.json({ success: true, config: getAdminConfig() });
});

router.post("/complete-task", (req: Request, res: Response) => {
  const { taskId, userId } = req.body as { taskId: string; userId: string };
  if (!taskId || !userId) {
    res.status(400).json({ success: false, message: "taskId এবং userId আবশ্যক" });
    return;
  }
  const task = getTaskById(taskId);
  if (!task) {
    res.status(404).json({ success: false, message: "টাস্ক পাওয়া যায়নি" });
    return;
  }
  if (task.expiresAt < new Date()) {
    res.status(400).json({ success: false, message: "এই টাস্কের মেয়াদ শেষ" });
    return;
  }
  const user = getUser(userId);
  if (user.completedTasks.includes(taskId)) {
    res.status(400).json({ success: false, message: "এই টাস্ক আগেই সম্পন্ন হয়েছে" });
    return;
  }
  const newCoins = user.coins + 1;
  updateUser(userId, {
    coins: newCoins,
    completedTasks: [...user.completedTasks, taskId],
  });

  if (user.referredBy) {
    const cfg = getAdminConfig();
    if (cfg.referralEnabled && cfg.perTaskCommission > 0) {
      const referrer = getUser(user.referredBy);
      updateUser(user.referredBy, {
        coins: referrer.coins + cfg.perTaskCommission,
        referralEarnings: referrer.referralEarnings + cfg.perTaskCommission,
      });
    }
  }

  sendTaskCompletion(userId, newCoins);
  req.log.info({ userId, taskId, coins: newCoins }, "Task completed");
  res.json({
    success: true,
    message: "টাস্ক সম্পন্ন! +1 কয়েন!",
    coins: newCoins,
    available: getAvailableTaskCount(userId),
    completed: getUser(userId).completedTasks.length,
  });
});

router.get("/user/:userId", (req: Request, res: Response) => {
  const user = getUser(req.params.userId);
  res.json({ success: true, user });
});

router.get("/tasks", (_req: Request, res: Response) => {
  res.json({ success: true, tasks: getActiveTasks() });
});

router.get("/task/:taskId", (req: Request, res: Response) => {
  const task = getTaskById(req.params.taskId);
  if (!task) {
    res.status(404).json({ success: false, message: "টাস্ক পাওয়া যায়নি" });
    return;
  }
  res.json({ success: true, task });
});

router.get("/current-task/:userId", (req: Request, res: Response) => {
  const { userId } = req.params;
  const task = getCurrentTaskForUser(userId);
  const user = getUser(userId);
  res.json({ success: true, task, user });
});

router.post("/add-task", (req: Request, res: Response) => {
  const { link } = req.body as { link: string };
  if (!link || !link.startsWith("http")) {
    res.status(400).json({ success: false, message: "সঠিক URL দিন" });
    return;
  }
  const task = addTask(link);
  req.log.info({ taskId: task.id, link }, "Task added via API");
  res.json({ success: true, task });
});

router.get("/admin/users", (_req: Request, res: Response) => {
  const allUsers = getAllUsers();
  const users = Object.entries(allUsers)
    .map(([id, u]) => ({ id, ...u }))
    .sort((a, b) => b.coins - a.coins);
  const totalCoins = users.reduce((s, u) => s + u.coins, 0);
  const totalCompleted = users.reduce((s, u) => s + u.completedTasks.length, 0);
  res.json({ success: true, users, count: users.length, totalCoins, totalCompleted });
});

router.get("/admin/withdrawals", (_req: Request, res: Response) => {
  const withdrawals = getWithdrawals();
  res.json({ success: true, withdrawals });
});

router.post("/admin/delete-task", (req: Request, res: Response) => {
  const { taskId } = req.body as { taskId: string };
  if (!taskId) {
    res.status(400).json({ success: false, message: "taskId আবশ্যক" });
    return;
  }
  const deleted = deleteTask(taskId);
  if (!deleted) {
    res.status(404).json({ success: false, message: "টাস্ক পাওয়া যায়নি" });
    return;
  }
  req.log.info({ taskId }, "Task deleted");
  res.json({ success: true, message: "টাস্ক মুছে ফেলা হয়েছে" });
});

router.post("/admin/process-withdrawal", async (req: Request, res: Response) => {
  const { withdrawalId, action } = req.body as { withdrawalId: string; action: "approve" | "reject" };
  if (!withdrawalId || !action) {
    res.status(400).json({ success: false, message: "withdrawalId এবং action আবশ্যক" });
    return;
  }
  const wr = getWithdrawalById(withdrawalId);
  if (!wr) {
    res.status(404).json({ success: false, message: "উইথড্র পাওয়া যায়নি" });
    return;
  }
  const status = action === "approve" ? "approved" : "rejected";
  updateWithdrawal(withdrawalId, status);

  if (action === "approve") {
    const user = getUser(wr.userId);
    updateUser(wr.userId, { coins: Math.max(0, user.coins - wr.amount) });
  }

  if (bot) {
    const userLang = getUser(wr.userId).language || "en";
    const msgText =
      action === "approve"
        ? userLang === "bn"
          ? `✅ আপনার ${wr.amount} কয়েনের উইথড্র অনুমোদন হয়েছে!`
          : `✅ Your withdrawal of ${wr.amount} coins has been approved!`
        : userLang === "bn"
        ? "❌ আপনার উইথড্র অনুরোধ বাতিল করা হয়েছে।"
        : "❌ Your withdrawal request was rejected.";
    bot.sendMessage(wr.userId, msgText).catch(() => {});
  }

  req.log.info({ withdrawalId, action }, "Withdrawal processed");
  res.json({ success: true, message: `উইথড্র ${status}` });
});

router.post("/admin/wallet", async (req: Request, res: Response) => {
  const { targetUserId, action, amount, reason } = req.body as {
    targetUserId: string;
    action: "add" | "deduct";
    amount: number;
    reason: string;
  };

  if (!targetUserId || !action || !amount || !reason) {
    res.status(400).json({ success: false, message: "সব তথ্য দেওয়া আবশ্যক" });
    return;
  }
  if (action !== "add" && action !== "deduct") {
    res.status(400).json({ success: false, message: "action হতে হবে add বা deduct" });
    return;
  }
  if (typeof amount !== "number" || amount <= 0) {
    res.status(400).json({ success: false, message: "সঠিক পরিমাণ দিন" });
    return;
  }

  const allUsers = getAllUsers();
  if (!allUsers[targetUserId]) {
    res.status(404).json({ success: false, message: "ইউজার পাওয়া যায়নি" });
    return;
  }

  const targetUser = getUser(targetUserId);
  const prevCoins = targetUser.coins;
  const newCoins = action === "add"
    ? prevCoins + amount
    : Math.max(0, prevCoins - amount);

  updateUser(targetUserId, { coins: newCoins });

  if (bot) {
    const userLang = getUser(targetUserId).language || "en";
    const notifyMsg = action === "add"
      ? userLang === "bn"
        ? `🎉 আপনার ওয়ালেটে +${amount} কয়েন যোগ হয়েছে!\n📝 কারণ: ${reason}`
        : `🎉 +${amount} coins added to your wallet!\n📝 Reason: ${reason}`
      : userLang === "bn"
        ? `⚠️ আপনার ওয়ালেট থেকে ${amount} কয়েন কাটা হয়েছে।\n📝 কারণ: ${reason}`
        : `⚠️ ${amount} coins deducted from your wallet.\n📝 Reason: ${reason}`;
    bot.sendMessage(targetUserId, notifyMsg).catch(() => {});
  }

  req.log.info({ targetUserId, action, amount, reason, prevCoins, newCoins }, "Admin wallet updated");
  res.json({ success: true, prevCoins, newCoins, targetUserId });
});

router.post("/admin/broadcast", async (req: Request, res: Response) => {
  const { message } = req.body as { message: string };
  if (!message) {
    res.status(400).json({ success: false, message: "বার্তা আবশ্যক" });
    return;
  }
  if (!bot) {
    res.status(503).json({ success: false, message: "বট চালু নেই" });
    return;
  }
  const allUsers = getAllUsers();
  const userIds = Object.keys(allUsers);
  let sent = 0;
  for (const uid of userIds) {
    try {
      await bot.sendMessage(uid, `📢 *বার্তা:*\n\n${message}`, { parse_mode: "Markdown" });
      sent++;
    } catch (_) {}
  }
  req.log.info({ sent, total: userIds.length }, "Broadcast sent");
  res.json({ success: true, sent, total: userIds.length });
});

export default router;
