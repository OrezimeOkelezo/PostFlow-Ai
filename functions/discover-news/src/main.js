const terms = {
  world: "world",
  africa: "Africa",
  nigeria: "Nigeria",
  politics: "politics",
  business: "business",
  technology: "technology",
  science: "science",
  health: "health",
  sports: "sports",
  entertainment: "entertainment"
};
export default async ({ req, res, log, error }) => {
  try {
    const body = req.bodyJson || {};
    const category = typeof body.category === "string" && terms[body.category] ? body.category : "world";
    const query = terms[category];
    const params = new URLSearchParams({ query: query, mode: "ArtList", format: "json", maxrecords: "30", sort: "HybridRel", timespan: "24h" });
    const response = await fetch("https://api.gdeltproject.org/api/v2/doc/doc?" + params.toString(), { headers: { "Accept": "application/json" } });
    if (!response.ok) {
      log("GDELT news discovery returned HTTP " + response.status);
      return res.json({ error: "The news discovery provider is temporarily unavailable." }, 502);
    }
    const payload = await response.json();
    const seen = new Set();
    const articles = (Array.isArray(payload.articles) ? payload.articles : [])
      .filter(item => item && typeof item.title === "string" && typeof item.url === "string" && /^https?:\/\//i.test(item.url))
      .filter(item => {
        const key = item.url.split("#")[0];
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 24)
      .map(item => ({
        title: String(item.title).slice(0, 300),
        url: item.url,
        domain: String(item.domain || new URL(item.url).hostname).slice(0, 120),
        seendate: item.seendate || "",
        sourcecountry: item.sourcecountry || "",
        language: item.language || ""
      }));
    log("Discovered " + articles.length + " source links for category " + category);
    return res.json({ category, articles, fetchedAt: new Date().toISOString(), note: "Discovery results are source leads. Review original reporting before generating or publishing an AI article." });
  } catch (err) {
    error(err);
    return res.json({ error: "Could not retrieve news sources right now." }, 500);
  }
};
