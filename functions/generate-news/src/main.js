export default async ({ req, res, log, error }) => {
  try {
    if (!req.headers["x-appwrite-user-jwt"]) return res.json({ error: "Sign in to generate newsroom articles." }, 401);
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return res.json({ error: "AI writing is not configured. Add OPENAI_API_KEY as a secret environment variable to the POSTFLOW news-generation function." }, 503);
    const body = req.bodyJson || {};
    const sourceTitle = typeof body.sourceTitle === "string" ? body.sourceTitle.trim().slice(0, 300) : "";
    const sourceUrl = typeof body.sourceUrl === "string" ? body.sourceUrl.trim().slice(0, 2000) : "";
    const sourceText = typeof body.sourceText === "string" ? body.sourceText.trim().slice(0, 12000) : "";
    const category = typeof body.category === "string" ? body.category.slice(0, 48) : "World";
    const instruction = typeof body.instruction === "string" ? body.instruction.trim().slice(0, 1000) : "";
    if (!sourceTitle || !/^https?:\/\//i.test(sourceUrl) || sourceText.length < 100) {
      return res.json({ error: "Provide the original source headline, a valid source URL and at least 100 characters of source reporting or notes." }, 400);
    }
    const completion = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You are the careful newsroom editor for POSTFLOW AI, an independent global publication. Create an original, clearly attributed article using ONLY facts present in the supplied source material. Do not add outside facts, invented quotes, numbers, dates, motives, context or claims. Do not copy source wording. If the material is insufficient, return needsReview true and explain the missing information. Never imply independent verification. Output JSON with title, summary, content (plain text paragraphs separated by blank lines), category, tags (array), seoTitle, seoDescription, needsReview (boolean), reviewReason. Write in neutral, precise newsroom style. Attribute material to the named publisher and link. No sensationalism." },
          { role: "user", content: JSON.stringify({ task: "Prepare an original article draft for editorial review. Do not publish.", category, sourceTitle, sourceUrl, sourceMaterial: sourceText, editorInstruction: instruction }) }
        ]
      })
    });
    const payload = await completion.json();
    if (!completion.ok) {
      error("News AI provider error: " + JSON.stringify(payload).slice(0, 1000));
      return res.json({ error: "The AI provider could not draft this article. Check the API key, model access and available credits." }, 502);
    }
    const raw = payload.choices?.[0]?.message?.content;
    if (!raw) return res.json({ error: "The AI provider returned an empty article." }, 502);
    const article = JSON.parse(raw);
    if (typeof article.title !== "string" || typeof article.content !== "string" || typeof article.summary !== "string") return res.json({ error: "The AI returned an incomplete article. Try again." }, 502);
    log("Generated a source-grounded newsroom draft for an authenticated editor.");
    return res.json({
      title: article.title.slice(0, 180), summary: article.summary.slice(0, 1800),
      content: article.content.slice(0, 20000), category,
      tags: Array.isArray(article.tags) ? article.tags.filter(x => typeof x === "string").slice(0, 10) : [],
      seoTitle: typeof article.seoTitle === "string" ? article.seoTitle.slice(0, 180) : "",
      seoDescription: typeof article.seoDescription === "string" ? article.seoDescription.slice(0, 500) : "",
      needsReview: article.needsReview === true,
      reviewReason: typeof article.reviewReason === "string" ? article.reviewReason.slice(0, 1000) : ""
    });
  } catch (err) {
    error(err);
    return res.json({ error: "Unexpected news-generation error. Please try again." }, 500);
  }
};