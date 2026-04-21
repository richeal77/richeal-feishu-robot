const express = require("express");
const config = require("./config");
const { createFeishuChannel } = require("./channels/feishu");
const { createWeixinChannel } = require("./channels/weixin");
const { ensureDataFile, getLatestData } = require("./services/dataService");
const { askOpenClaw } = require("./services/openClawService");

const app = express();
app.use(express.json({ type: "*/*" }));

ensureDataFile(config.dataFile);

const feishuChannel = createFeishuChannel({
  config: config.feishu,
  dataFile: config.dataFile,
  openClawBase: config.openClawBase,
  openClawToken: config.openClawToken
});

const weixinChannel = createWeixinChannel({
  config: config.weixin,
  dataFile: config.dataFile,
  openClawBase: config.openClawBase,
  openClawToken: config.openClawToken
});

feishuChannel.registerRoutes(app);
weixinChannel.registerRoutes(app);

app.post("/send-morning", async (_req, res) => {
  const msg = `【昨日数据收集】

点赞：
收藏：
评论：
私信：
加微信：`;

  await feishuChannel.sendText(config.feishu.targetChatId, msg);
  res.send("ok");
});

app.post("/send-material", async (_req, res) => {
  const msg = `【今日素材】

是否有：
特价房源：
成交案例：
客户故事：`;

  await feishuChannel.sendText(config.feishu.targetChatId, msg);
  res.send("ok");
});

app.post("/generate", async (_req, res) => {
  const data = getLatestData(config.dataFile);
  const hasData = data && data.like !== undefined;

  const prompt = hasData
    ? `昨日数据：
点赞${data.like}
私信${data.dm}

生成内容`
    : "没有提供任何数据，直接生成内容";

  const result = await askOpenClaw({
    baseUrl: config.openClawBase,
    token: config.openClawToken,
    channel: "feishu",
    chatId: config.feishu.targetChatId,
    message: prompt
  });

  await feishuChannel.sendText(config.feishu.targetChatId, result);
  res.send("ok");
});

app.listen(config.port, () => {
  console.log(`Server running at http://127.0.0.1:${config.port}`);
});
