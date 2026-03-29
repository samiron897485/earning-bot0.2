export interface AdminConfig {
  minWithdraw: number;
  coinToMoneyRate: number;
  taskDuration: number;
  taskExpiry: number;
  referralEnabled: boolean;
  referralBonus: number;
  perTaskCommission: number;
  lifetimeCommission: boolean;
  supportLink: string;
  defaultLanguage: "en" | "bn";
}

export const adminConfig: AdminConfig = {
  minWithdraw: 10,
  coinToMoneyRate: 10,
  taskDuration: 20,
  taskExpiry: 12,
  referralEnabled: true,
  referralBonus: 2,
  perTaskCommission: 0,
  lifetimeCommission: false,
  supportLink: "",
  defaultLanguage: "en",
};

export function getAdminConfig(): AdminConfig {
  return adminConfig;
}

export function updateAdminConfig(data: Partial<AdminConfig>): void {
  Object.assign(adminConfig, data);
}

export interface Task {
  id: string;
  link: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  userName: string;
  amount: number;
  whatsapp: string;
  accountName: string;
  qrFileId: string;
  status: "pending" | "approved" | "rejected";
  createdAt: Date;
}

export interface UserData {
  coins: number;
  completedTasks: string[];
  skippedTasks: string[];
  currentTaskIndex: number;
  language: "bn" | "en";
  whatsapp?: string;
  accountName?: string;
  qrFileId?: string;
  lastMessageId?: number;
  referralCode: string;
  referredBy?: string;
  referralEarnings: number;
  totalReferrals: number;
}

const tasks: Task[] = [];
const users: Record<string, UserData> = {};
const withdrawals: WithdrawalRequest[] = [];

export type WithdrawStep = "amount" | "whatsapp" | "name" | "qr";
const pendingWithdrawInput: Record<string, {
  step: WithdrawStep;
  amount?: number;
  whatsapp?: string;
  name?: string;
}> = {};

const pendingTaskInput: Record<string, boolean> = {};

function generateReferralCode(userId: string): string {
  return `REF${userId.slice(-6).toUpperCase()}`;
}

export function getUser(userId: string): UserData {
  if (!users[userId]) {
    users[userId] = {
      coins: 0,
      completedTasks: [],
      skippedTasks: [],
      currentTaskIndex: 0,
      language: adminConfig.defaultLanguage,
      referralCode: generateReferralCode(userId),
      referralEarnings: 0,
      totalReferrals: 0,
    };
  }
  return users[userId];
}

export function updateUser(userId: string, data: Partial<UserData>): void {
  const user = getUser(userId);
  users[userId] = { ...user, ...data };
}

export function getUserByReferralCode(code: string): string | null {
  for (const [userId, user] of Object.entries(users)) {
    if (user.referralCode === code) return userId;
  }
  return null;
}

export function getActiveTasks(): Task[] {
  const now = new Date();
  return tasks.filter((t) => t.expiresAt > now);
}

export function getTaskById(taskId: string): Task | undefined {
  return tasks.find((t) => t.id === taskId);
}

export function addTask(link: string): Task {
  const expiryHours = adminConfig.taskExpiry;
  const newTask: Task = {
    id: `task_${Date.now()}`,
    link,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + expiryHours * 60 * 60 * 1000),
  };
  tasks.push(newTask);
  return newTask;
}

export function deleteTask(taskId: string): boolean {
  const idx = tasks.findIndex((t) => t.id === taskId);
  if (idx === -1) return false;
  tasks.splice(idx, 1);
  return true;
}

export function getCurrentTaskForUser(userId: string): Task | null {
  const user = getUser(userId);
  const activeTasks = getActiveTasks();
  const available = activeTasks.filter(
    (t) => !user.completedTasks.includes(t.id) && !user.skippedTasks.includes(t.id)
  );
  if (available.length === 0) return null;
  const idx = user.currentTaskIndex % available.length;
  return available[idx] || available[0];
}

export function getAvailableTaskCount(userId: string): number {
  const user = getUser(userId);
  const activeTasks = getActiveTasks();
  return activeTasks.filter(
    (t) => !user.completedTasks.includes(t.id) && !user.skippedTasks.includes(t.id)
  ).length;
}

export function getAllUsers(): Record<string, UserData> {
  return users;
}

export function addWithdrawal(
  userId: string,
  userName: string,
  amount: number,
  whatsapp: string,
  accountName: string,
  qrFileId: string
): WithdrawalRequest {
  const wr: WithdrawalRequest = {
    id: `wd_${Date.now()}`,
    userId,
    userName,
    amount,
    whatsapp,
    accountName,
    qrFileId,
    status: "pending",
    createdAt: new Date(),
  };
  withdrawals.push(wr);
  return wr;
}

export function getWithdrawals(status?: WithdrawalRequest["status"]): WithdrawalRequest[] {
  if (status) return withdrawals.filter((w) => w.status === status);
  return [...withdrawals];
}

export function updateWithdrawal(id: string, status: WithdrawalRequest["status"]): WithdrawalRequest | null {
  const w = withdrawals.find((x) => x.id === id);
  if (!w) return null;
  w.status = status;
  return w;
}

export function getWithdrawalById(id: string): WithdrawalRequest | undefined {
  return withdrawals.find((w) => w.id === id);
}

export function setPendingWithdraw(
  userId: string,
  step: WithdrawStep,
  data?: { amount?: number; whatsapp?: string; name?: string }
): void {
  pendingWithdrawInput[userId] = { step, ...data };
}

export function getPendingWithdraw(userId: string) {
  return pendingWithdrawInput[userId];
}

export function clearPendingWithdraw(userId: string): void {
  delete pendingWithdrawInput[userId];
}

export function setPendingTaskInput(userId: string): void {
  pendingTaskInput[userId] = true;
}

export function clearPendingTaskInput(userId: string): void {
  delete pendingTaskInput[userId];
}

export function isPendingTaskInput(userId: string): boolean {
  return !!pendingTaskInput[userId];
}

const pendingSettingInput: Record<string, string> = {};

export function setPendingSettingInput(userId: string, key: string): void {
  pendingSettingInput[userId] = key;
}

export function getPendingSettingInput(userId: string): string | undefined {
  return pendingSettingInput[userId];
}

export function clearPendingSettingInput(userId: string): void {
  delete pendingSettingInput[userId];
}

export type WalletStep = "userId" | "amount" | "reason";
const pendingWalletInput: Record<string, {
  step: WalletStep;
  targetUserId?: string;
  action?: "add" | "deduct";
  amount?: number;
}> = {};

export function setPendingWalletInput(
  adminId: string,
  step: WalletStep,
  data?: { targetUserId?: string; action?: "add" | "deduct"; amount?: number }
): void {
  pendingWalletInput[adminId] = { step, ...data };
}

export function getPendingWalletInput(adminId: string) {
  return pendingWalletInput[adminId];
}

export function clearPendingWalletInput(adminId: string): void {
  delete pendingWalletInput[adminId];
}

export { tasks, users, withdrawals };
