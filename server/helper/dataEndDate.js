const fs = require("fs");
const path = require("path");

// Same geographyHierarchy.json the UI loads. Where the server is deployed apart
// from the client folder, set GEOGRAPHY_CONFIG_PATH to the served copy.
const CONFIG_PATH =
  process.env.GEOGRAPHY_CONFIG_PATH ||
  path.join(__dirname, "../../client/public/config/geographyHierarchy.json");

let cache = { mtimeMs: 0, value: null };

// Returns dataEndDate as DD-MM-YYYY. Re-reads only when the file has changed,
// so a replaced file takes effect without restarting the server.
function getDataEndDate() {
  const { mtimeMs } = fs.statSync(CONFIG_PATH);
  if (mtimeMs !== cache.mtimeMs) {
    const { dataEndDate } = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dataEndDate || "")) {
      throw new Error(`'dataEndDate' missing or not YYYY-MM-DD in ${CONFIG_PATH}`);
    }
    cache = { mtimeMs, value: dataEndDate.split("-").reverse().join("-") };
  }
  return cache.value;
}

module.exports = { getDataEndDate };
