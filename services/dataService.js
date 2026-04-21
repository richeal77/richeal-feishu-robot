const fs = require("fs");

function ensureDataFile(dataFile) {
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, JSON.stringify({ history: [] }, null, 2), "utf8");
  }
}

function readDataFile(dataFile) {
  ensureDataFile(dataFile);

  try {
    const raw = fs.readFileSync(dataFile, "utf8");
    const parsed = JSON.parse(raw);

    if (!parsed || !Array.isArray(parsed.history)) {
      return { history: [] };
    }

    return parsed;
  } catch {
    return { history: [] };
  }
}

function saveData(dataFile, record) {
  const data = readDataFile(dataFile);
  data.history.push(record);
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), "utf8");
}

function getLatestData(dataFile) {
  const data = readDataFile(dataFile);
  return data.history[data.history.length - 1] || {};
}

function parseFeedbackData(text) {
  if (!text) return null;

  const likeMatch = text.match(/点赞\s*[:：]?\s*(\d+)/);
  const dmMatch = text.match(/私信\s*[:：]?\s*(\d+)/);

  if (!likeMatch || !dmMatch) {
    return null;
  }

  return {
    like: Number(likeMatch[1]),
    dm: Number(dmMatch[1]),
    time: new Date().toISOString()
  };
}

module.exports = {
  ensureDataFile,
  readDataFile,
  saveData,
  getLatestData,
  parseFeedbackData
};
