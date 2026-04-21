const https = require("https");
const axios = require("axios");
const { extractText } = require("../services/textService");
const { handleIncomingText } = require("../services/bridgeService");

const insecureHttpsAgent = new https.Agent({ rejectUnauthorized: false });

function createFeishuChannel({ config, dataFile, openClawBase, openClawToken }) {
  async function getTenantAccessToken() {
    const resp = await axios.post(
      "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal",
      {
        app_id: config.appId,
        app_secret: config.appSecret
      },
      {
        httpsAgent: insecureHttpsAgent
      }
    );

    return resp.data.tenant_access_token;
  }

  async function sendText(chatId, text) {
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

  function registerRoutes(app) {
    app.post("/webhook/feishu", async (req, res) => {
      const body = req.body || {};

      if (body.type === "url_verification") {
        return res.json({ challenge: body.challenge });
      }

      res.json({ ok: true });

      try {
        const msg = body.event?.message;
        if (!msg || msg.message_type !== "text") return;

        const chatId = msg.chat_id;
        const text = extractText(msg.content);

        await handleIncomingText({
          channel: "feishu",
          chatId,
          rawText: text,
          sendText,
          dataFile,
          openClawBase,
          openClawToken
        });
      } catch (err) {
        console.error("[feishu] webhook error:", err.message);
      }
    });
  }

  return {
    registerRoutes,
    sendText
  };
}

module.exports = {
  createFeishuChannel
};
