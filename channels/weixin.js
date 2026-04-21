const axios = require("axios");
const { handleIncomingText } = require("../services/bridgeService");

function createWeixinChannel({ config, dataFile, openClawBase, openClawToken }) {
  async function sendText(chatId, text, body = {}) {
    // 优先使用请求内给的回调地址
    if (body.reply_url) {
      await axios.post(body.reply_url, { text, chatId });
      return;
    }

    // 兼容企业微信机器人 webhook
    if (config.botWebhookUrl) {
      await axios.post(config.botWebhookUrl, {
        msgtype: "text",
        text: {
          content: text
        }
      });
      return;
    }

    console.log("[weixin] 未配置回复通道，跳过发送：", text);
  }

  function extractWeixinText(body) {
    return (
      body?.text ||
      body?.content ||
      body?.message?.text ||
      body?.message?.content ||
      body?.xml?.Content ||
      ""
    );
  }

  function extractChatId(body) {
    return (
      body?.chat_id ||
      body?.conversation_id ||
      body?.FromUserName ||
      body?.xml?.FromUserName ||
      "weixin-default"
    );
  }

  async function processIncomingMessage(req, res) {
    const body = req.body || {};

    // 企业微信回调 URL 校验（部分场景会通过 POST 回调）
    const echoFromBody = body.echostr || req.query?.echostr;
    if (echoFromBody) {
      return res.send(String(echoFromBody));
    }

    res.json({ ok: true });

    try {
      const text = extractWeixinText(body);
      if (!text) return;

      const chatId = extractChatId(body);

      await handleIncomingText({
        channel: "weixin",
        chatId,
        rawText: text,
        sendText: (id, replyText) => sendText(id, replyText, body),
        dataFile,
        openClawBase,
        openClawToken
      });
    } catch (err) {
      console.error("[weixin] webhook error:", err.message);
    }
  }

  function registerRoutes(app) {
    // 企业微信常见验证入口：GET /wecom?echostr=xxx
    const verifyHandler = (req, res) => {
      const echostr = req.query?.echostr;
      if (echostr) {
        return res.send(String(echostr));
      }
      return res.status(400).send("missing echostr");
    };

    app.get("/wecom", verifyHandler);
    app.get("/webhook/weixin", verifyHandler);

    // 消息回调入口
    app.post("/wecom", processIncomingMessage);

    // 兼容旧路径，避免已有配置失效
    app.post("/webhook/weixin", processIncomingMessage);
  }

  return {
    registerRoutes,
    sendText
  };
}

module.exports = {
  createWeixinChannel
};
