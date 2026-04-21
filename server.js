const https = require("https");
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const express = require("express");

const insecureHttpsAgent = new https.Agent({ rejectUnauthorized: false });

const app = express();
app.use(express.json({ type: "*/*" }));

// ===== 必填 =====
const FEISHU_APP_ID = "cli_a933cf4ac839dbca";
const FEISHU_APP_SECRET = "TQOvYgPiCeoZwfhQbuuqBciAgSLFMk5a";
const OPENCLAW_TOKEN = "f14bb44da19706cf397998222cf75d7150283c6ff5dab2ff";
const TARGET_CHAT_ID = "oc_ab1ec9ec7362b68f51301270eadb2f7f";
// =================

// OpenClaw
const OPENCLAW_BASE = "http://127.0.0.1:18789";

// 数据文件
const DATA_FILE = path.join(__dirname, "data.json");

// 初始化数据文件
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify({ history: [] }, null, 2));
}

// ===== 工具函数 =====

// 获取飞书 token
async function getTenantAccessToken() {
  const resp = await axios.post(
    "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal",
    {
      app_id: FEISHU_APP_ID,
      app_secret: FEISHU_APP_SECRET
    },
    {
      httpsAgent: insecureHttpsAgent
    }
  );

  return resp.data.tenant_access_token;
}

// 发飞书消息
async function sendFeishuText(chatId, text) {
  const token = await getTenantAccessToken();

  await axios.post(
    "https://open.feishu.cn/open-apis/im/v1/messages",
    {
      receive_id: chatId,
      msg_type: "text",
      content: JSON.stringify({ text })
    },
    {
      headers: {
        Authorization: `Bearer ${token}`
      },
      params: {
        receive_id_type: "chat_id"
      }
    }
  );
}

// 提取文本
function extractText(content) {
  try {
    return JSON.parse(content).text || "";
  } catch {
    return content;
  }
}

// 去 @ 机器人标记，兼容飞书 <at ...></at> 与普通 @xxx
function stripBotMention(text) {
  if (!text) return "";

  return text
    .replace(/<at\b[^>]*>.*?<\/at>/g, " ")
    .replace(/@\S+/g, " ")
    .replace(/[\u00A0\u3000]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ===== 数据处理 =====

function readDataFile() {
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);

    if (!parsed || !Array.isArray(parsed.history)) {
      return { history: [] };
    }

    return parsed;
  } catch {
    return { history: [] };
  }
}

function saveData(record) {
  const data = readDataFile();
  data.history.push(record);
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

function getLatestData() {
  const data = readDataFile();
  return data.history[data.history.length - 1] || {};
}

function parseFeedbackData(text) {
  if (!text) return null;

  // 支持：点赞65 / 点赞 65 / 点赞：65 / 点赞: 65
  //      私信2 / 私信 2 / 私信：2 / 私信: 2
  const likeMatch = text.match(/点赞\s*[:：]?\s*(\d+)/);
  const dmMatch = text.match(/私信\s*[:：]?\s*(\d+)/);

  if (!likeMatch || !dmMatch) return null;

  return {
    like: Number(likeMatch[1]),
    dm: Number(dmMatch[1]),
    time: new Date().toISOString()
  };
}

// ===== 调 openclaw =====

async function askOpenClaw(message, chatId) {
  const sessionKey = `agent:realestate:feishu:group:${chatId}`;

  const resp = await axios.post(
    `${OPENCLAW_BASE}/v1/chat/completions`,
    {
      //model: "openclaw/realestate",
      model: "qwen3/qwen3-max",
      messages: [{ role: "user", content: message }]
    },
    {
      headers: {
        Authorization: `Bearer ${OPENCLAW_TOKEN}`,
        "x-openclaw-session-key": sessionKey
      },
      timeout: 120000
    }
  );

  return resp.data.choices?.[0]?.message?.content || "无返回";
}

// ===== 飞书 webhook =====

app.post("/webhook/feishu", async (req, res) => {
  const body = req.body || {};

  // 验证
  if (body.type === "url_verification") {
    return res.json({ challenge: body.challenge });
  }

  res.json({ ok: true });

  try {
    const msg = body.event?.message;
    if (!msg || msg.message_type !== "text") return;

    const chatId = msg.chat_id;
    const text = stripBotMention(extractText(msg.content));

    console.log("收到：", text);

    // ===== 解析数据 =====
    const record = parseFeedbackData(text);

    console.log("反馈记录 record：", record);
    if (record) {
      console.log("反馈记录：", record);
      saveData(record);

      await sendFeishuText(chatId, "数据已记录 ✅");
      return;
    }

    // ===== 正常走 agent =====
    const reply = await askOpenClaw(text, chatId);

    await sendFeishuText(chatId, reply);

  } catch (err) {
    console.error(err.message);
  }
});

// ===== 定时接口 =====

// 1️⃣ 早上要数据
app.post("/send-morning", async (req, res) => {
  const msg = `【昨日数据收集】

点赞：
收藏：
评论：
私信：
加微信：`;

  await sendFeishuText(TARGET_CHAT_ID, msg);

  res.send("ok");
});

// 2️⃣ 中午要素材
app.post("/send-material", async (req, res) => {
  const msg = `【今日素材】

是否有：
特价房源：
成交案例：
客户故事：`;

  await sendFeishuText(TARGET_CHAT_ID, msg);

  res.send("ok");
});

// 3️⃣ 下午生成内容（核心）
app.post("/generate", async (req, res) => {
  const data = getLatestData();

  const hasData = data && data.like !== undefined;

  const prompt = hasData
    ? `昨日数据：
    点赞${data.like}
    私信${data.dm}

    生成内容`
    : `没有提供任何数据，直接生成内容`;

  const result = await askOpenClaw(prompt, TARGET_CHAT_ID);

  await sendFeishuText(TARGET_CHAT_ID, result);

  res.send("ok");
});

// ===== 启动 =====

app.listen(3001, () => {
  console.log("Server running at http://127.0.0.1:3001");
});
