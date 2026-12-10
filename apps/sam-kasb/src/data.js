import { getJWTToken } from "./auth";

const DATA_API_URL = import.meta.env.VITE_NEON_DATA_API_URL;

function ensureConfig() {
  if (!DATA_API_URL) throw new Error("Missing VITE_NEON_DATA_API_URL");
}

async function request(table, options = {}) {
  ensureConfig();
  const token = await getJWTToken();
  if (!token) throw new Error("سجّل الدخول أولاً.");

  const url = DATA_API_URL.replace(/\/$/, "") + "/" + table +
    (options.query ? "?" + options.query : "");

  const headers = {
    Authorization: "Bearer " + token,
    Accept: "application/json",
  };

  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.returning) headers.Prefer = "return=representation";

  const response = await fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const raw = await response.text();
  let payload = null;
  try { payload = raw ? JSON.parse(raw) : null; } catch { payload = raw; }

  if (!response.ok) {
    const message = payload?.message || payload?.details || payload?.hint ||
      (typeof payload === "string" ? payload : "تعذر تنفيذ الطلب.");
    const error = new Error(message);
    error.code = payload?.code;
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function ensureAccount(user) {
  const id = user.id;
  const profileQuery = "select=id,public_user_no,display_name,country_code,preferred_language&id=eq." + encodeURIComponent(id);
  let rows = await request("profiles", { query: profileQuery });
  let profile = rows?.[0] || null;

  if (!profile) {
    try {
      // The database trigger allocates the unique 8-digit public number.
      const inserted = await request("profiles", {
        method: "POST",
        returning: true,
        body: [{
          id,
          display_name: user.name || user.email?.split("@")[0] || "SAM User",
          preferred_language: "ar",
        }],
      });
      profile = inserted?.[0] || null;
    } catch (error) {
      // A parallel sign-in may have created the profile first; fetch it.
      if (error.code !== "23505" && error.status !== 409) throw error;
      rows = await request("profiles", { query: profileQuery });
      profile = rows?.[0] || null;
    }
    if (!profile) throw new Error("تعذر إنشاء الملف الشخصي. أعد المحاولة.");
  }

  const walletRows = await request("wallet_accounts", {
    query: "select=user_id,points_balance,cash_balance_minor,currency&user_id=eq." + encodeURIComponent(id),
  });
  let wallet = walletRows?.[0] || null;
  if (!wallet) {
    try {
      const created = await request("wallet_accounts", {
        method: "POST",
        returning: true,
        body: [{ user_id: id, points_balance: 0, cash_balance_minor: 0 }],
      });
      wallet = created?.[0] || null;
    } catch (error) {
      if (error.code !== "23505" && error.status !== 409) throw error;
      const retry = await request("wallet_accounts", {
        query: "select=user_id,points_balance,cash_balance_minor,currency&user_id=eq." + encodeURIComponent(id),
      });
      wallet = retry?.[0] || null;
    }
  }
  if (!wallet) throw new Error("تعذر إنشاء المحفظة. أعد المحاولة.");
  return { profile, wallet };
}

export async function loadDashboard(userId, countryCode) {
  const userFilter = encodeURIComponent(userId);
  const requests = [
    request("wallet_accounts", { query: "select=user_id,points_balance,cash_balance_minor,currency&user_id=eq." + userFilter }),
    request("wallet_transactions", { query: "select=id,kind,points_delta,cash_delta_minor,currency,description,created_at&user_id=eq." + userFilter + "&order=created_at.desc&limit=8" }),
    request("tasks", { query: "select=id,title,description,task_type,reward_points,countries,terms,created_at&status=eq.active&order=created_at.desc" }),
    request("task_submissions", { query: "select=id,task_id,status,created_at,submitted_at&user_id=eq." + userFilter + "&order=created_at.desc&limit=30" }),
    request("notifications", { query: "select=id,title,body,read_at,created_at&user_id=eq." + userFilter + "&order=created_at.desc&limit=8" }),
    request("redemption_requests", { query: "select=id,reward_id,points_cost,country_code,status,created_at,reviewed_at&user_id=eq." + userFilter + "&order=created_at.desc&limit=20" }),
    countryCode ? request("reward_catalog", { query: "select=id,title,reward_type,cost_points,cash_value_minor,currency,country_code&status=eq.active&country_code=eq." + encodeURIComponent(countryCode) }) : Promise.resolve([]),
  ];

  const [walletRows, transactions, tasks, submissions, notifications, redemptions, rewards] = await Promise.all(requests);
  return {
    wallet: walletRows?.[0] || { points_balance: 0, cash_balance_minor: 0, currency: "USD" },
    transactions: transactions || [],
    tasks: tasks || [],
    submissions: submissions || [],
    notifications: notifications || [],
    redemptions: redemptions || [],
    rewards: rewards || [],
  };
}

export async function startTask(userId, taskId) {
  return request("task_submissions", {
    method: "POST",
    returning: true,
    body: [{ user_id: userId, task_id: taskId, status: "started" }],
  });
}

export async function updateCountry(userId, countryCode) {
  return request("profiles", {
    method: "PATCH",
    query: "id=eq." + encodeURIComponent(userId),
    returning: true,
    body: { country_code: countryCode || null },
  });
}

export async function markNotificationRead(id) {
  return request("notifications", {
    method: "PATCH",
    query: "id=eq." + encodeURIComponent(id),
    body: { read_at: new Date().toISOString() },
  });
}
export async function requestRedemption(rewardId) {
  return request("rpc/request_redemption", {
    method: "POST",
    body: { p_reward_id: rewardId },
  });
}

export async function updateLanguage(userId, language) {
  if (!["ar", "tr", "en"].includes(language)) {
    throw new Error("Unsupported language.");
  }
  return request("profiles", {
    method: "PATCH",
    query: "id=eq." + encodeURIComponent(userId),
    returning: true,
    body: { preferred_language: language },
  });
}

export async function updateDisplayName(userId, displayName) {
  const name = String(displayName || "").trim();
  if (name.length < 2 || name.length > 80) throw new Error("Name must be between 2 and 80 characters.");
  return request("profiles", {
    method: "PATCH",
    query: "id=eq." + encodeURIComponent(userId),
    returning: true,
    body: { display_name: name },
  });
}
