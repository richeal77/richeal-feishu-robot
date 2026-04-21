const { normalizeText } = require("./textService");
const { parseFeedbackData, saveData } = require("./dataService");
const { askOpenClaw } = require("./openClawService");

async function handleIncomingText({
  channel,
  chatId,
  rawText,
  sendText,
  dataFile,
  openClawBase,
  openClawToken
}) {
  const text = normalizeText(rawText);
  if (!text) return;

  console.log(`[${channel}] 收到：`, text);

  const record = parseFeedbackData(text);
  console.log(`[${channel}] 反馈记录：`, record);

  if (record) {
    saveData(dataFile, {
      ...record,
      channel,
      chatId
    });
    await sendText(chatId, "数据已记录 ✅");
    return;
  }

  const reply = await askOpenClaw({
    baseUrl: openClawBase,
    token: openClawToken,
    channel,
    chatId,
    message: text
  });

  await sendText(chatId, reply);
}

module.exports = {
  handleIncomingText
};
