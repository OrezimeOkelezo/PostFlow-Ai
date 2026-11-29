export default async ({ req, res, log, error }) => {
  try {
    if (!req.headers["x-appwrite-user-jwt"]) {
      return res.json({ error: "Sign in again to generate an image." }, 401);
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return res.json({ error: "AI image generation is not configured. Add the server-side OPENAI_API_KEY secret to this Appwrite Function." }, 503);
    }

    const body = req.bodyJson || {};
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const styles = ["photorealistic", "editorial", "minimal", "illustration", "3d", "watercolor"];
    const style = styles.includes(body.style) ? body.style : "photorealistic";
    const sizes = { square: "1024x1024", portrait: "1024x1536", landscape: "1536x1024" };
    const size = sizes[body.aspectRatio] || sizes.square;

    if (prompt.length < 8 || prompt.length > 2500) {
      return res.json({ error: "Describe your image in 8 to 2,500 characters." }, 400);
    }

    const styleGuidance = {
      photorealistic: "Create a polished, photorealistic commercial image with natural materials and believable lighting.",
      editorial: "Create a refined editorial art direction with thoughtful composition and premium visual storytelling.",
      minimal: "Create a minimal composition with generous negative space, restrained details and a clean visual hierarchy.",
      illustration: "Create a distinctive, professionally art-directed illustration with clear shapes and a cohesive palette.",
      "3d": "Create a high-quality 3D-rendered scene with carefully controlled materials, lighting and depth.",
      watercolor: "Create an elegant watercolor-style image with organic pigment textures and soft transitions."
    };

    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-2.5-flare",
        prompt: `${prompt}\\n\\nArt direction: ${styleGuidance[style]} Create an original social media visual. Avoid watermarks, brand logos and invented legible text.`,
        size,
        quality: "medium",
        output_format: "png",
        n: 1
      })
    });

    const payload = await response.json();
    if (!response.ok) {
      error("Image provider request failed: " + JSON.stringify(payload).slice(0, 1200));
      if (response.status === 401 || response.status === 403) {
        return res.json({ error: "The image provider rejected the configured API credentials or account access." }, 502);
      }
      if (response.status === 429) {
        return res.json({ error: "The image provider rate limit or available credits have been reached. Try again later." }, 429);
      }
      return res.json({ error: "The image provider could not create this image. Check provider access and try again." }, 502);
    }

    const imageBase64 = payload.data?.[0]?.b64_json;
    if (!imageBase64) return res.json({ error: "The image provider returned no image data." }, 502);
    log("Generated an image for an authenticated POSTFLOW AI user.");
    return res.json({ imageBase64, mimeType: "image/png", size });
  } catch (err) {
    error(err);
    return res.json({ error: "Unexpected image generation error. Please try again." }, 500);
  }
};
