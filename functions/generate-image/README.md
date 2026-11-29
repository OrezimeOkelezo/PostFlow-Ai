# POSTFLOW AI image generation function

This Appwrite Function generates one original post image for an authenticated user. It does not publish the image to social platforms.

## Runtime
- Appwrite Node.js 22 runtime
- Entrypoint: `src/main.js`
- Uses the OpenAI Images API over HTTPS; no GPU host or client-side provider SDK is required.

## Required server-side environment variables
- `OPENAI_API_KEY` (secret): provider API key.
- `OPENAI_IMAGE_MODEL` (optional): defaults to `gpt-image-2.5-flare`.

Never add these values to frontend `VITE_*` variables, GitHub source, browser storage, or chat.

## Invocation
Call while the user is signed in to Appwrite. The function requires Appwrite's `x-appwrite-user-jwt` request header.

Request JSON:
```json
{
  "prompt": "A premium product photograph of a ceramic coffee cup on a sunlit table",
  "style": "photorealistic",
  "aspectRatio": "square"
}
```

Supported styles: `photorealistic`, `editorial`, `minimal`, `illustration`, `3d`, `watercolor`.
Supported aspect ratios: `square`, `portrait`, `landscape`.

Returns a PNG as base64 JSON. The signed-in frontend converts it to a file and uploads it to the user's private `post-media` Appwrite Storage bucket when the post draft is saved.

## Deploy
Create an Appwrite Function in the POSTFLOW AI project:
- Name: POSTFLOW AI Image Generation
- Function ID: `postflow-ai-image` (or update the frontend constant if you choose another ID)
- Runtime: Node.js 22
- Entrypoint: `src/main.js`
- Add `OPENAI_API_KEY` as a secret environment variable.
- Optionally set `OPENAI_IMAGE_MODEL` as a server-side environment variable.
- Upload this directory and build/activate the deployment.

The function source is committed to GitHub. It is not active until it is created and deployed in the Appwrite Console and provider access is configured. Image generation incurs provider usage charges and may require organization verification. Do not enable it for users until billing, limits and policy notices are configured.
