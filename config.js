const path = require("path");

const config = {
  port: Number(process.env.PORT || 3001),
  openClawBase: process.env.OPENCLAW_BASE || "http://127.0.0.1:18789",
  openClawToken: process.env.OPENCLAW_TOKEN || "f14bb44da19706cf397998222cf75d7150283c6ff5dab2ff",
  dataFile: path.join(__dirname, "data.json"),

  feishu: {
    appId: process.env.FEISHU_APP_ID || "cli_a933cf4ac839dbca",
    appSecret: process.env.FEISHU_APP_SECRET || "TQOvYgPiCeoZwfhQbuuqBciAgSLFMk5a",
    targetChatId: process.env.FEISHU_TARGET_CHAT_ID || "oc_ab1ec9ec7362b68f51301270eadb2f7f"
  },

  weixin: {
    botWebhookUrl: process.env.WEIXIN_BOT_WEBHOOK_URL || ""
  }
};

module.exports = config;
