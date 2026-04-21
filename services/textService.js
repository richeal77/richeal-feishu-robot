function extractText(content) {
  try {
    return JSON.parse(content).text || "";
  } catch {
    return content || "";
  }
}

function normalizeText(text) {
  if (!text) return "";

  return String(text)
    .replace(/<at\b[^>]*>.*?<\/at>/g, " ")
    .replace(/@\S+/g, " ")
    .replace(/[\u00A0\u3000]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

module.exports = {
  extractText,
  normalizeText
};
