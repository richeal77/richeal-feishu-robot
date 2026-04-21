const axios = require("axios");

async function askOpenClaw({ baseUrl, token, channel, chatId, message }) {
  const sessionKey = `agent:realestate:${channel}:group:${chatId || "default"}`;

  const resp = await axios.post(
    `${baseUrl}/v1/chat/completions`,
    {
      model: "qwen3/qwen3-max",
      messages: [{ role: "user", content: message }]
    },
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "x-openclaw-session-key": sessionKey
      },
      timeout: 120000
    }
  );

  return resp.data.choices?.[0]?.message?.content || "无返回";
}

module.exports = {
  askOpenClaw
};
