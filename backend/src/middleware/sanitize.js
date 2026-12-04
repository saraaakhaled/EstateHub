const xss = require("xss");

// Removes Mongo operators ($...) / dotted keys and strips HTML/JS from every string in req.body.
function clean(value) {
  if (typeof value === "string") return xss(value, { whiteList: {}, stripIgnoreTag: true, stripIgnoreTagBody: ["script", "style"] });
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith("$") || k.includes(".")) continue;
      out[k] = clean(v);
    }
    return out;
  }
  return value;
}

module.exports = (req, _res, next) => {
  if (req.body && typeof req.body === "object") req.body = clean(req.body);
  next();
};
