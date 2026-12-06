// One-time YouTube sign-in: gets a refresh token for upload + scheduling + analytics and saves it to pipeline/.env.
//   node pipeline/local/yt-auth.mjs      (needs YT_CLIENT_ID / YT_CLIENT_SECRET of a "Desktop app" OAuth client)
// IMPORTANT: set the OAuth consent screen to "In production" first. In "Testing", Google expires the token after 7 days.
import http from "node:http";
import { exec } from "node:child_process";
import { E, setEnv, log } from "./lib.mjs";

const PORT = 53682;
const redirect = `http://127.0.0.1:${PORT}/`;
const scopes = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube",
  "https://www.googleapis.com/auth/youtube.force-ssl", // commentThreads.list (trends.mjs top comments)
  "https://www.googleapis.com/auth/yt-analytics.readonly",
];
const url =
  "https://accounts.google.com/o/oauth2/v2/auth?" +
  new URLSearchParams({ client_id: E.YT_CLIENT_ID, redirect_uri: redirect, response_type: "code", scope: scopes.join(" "), access_type: "offline", prompt: "consent" });

const server = http.createServer(async (req, res) => {
  const code = new URL(req.url, redirect).searchParams.get("code");
  if (!code) return res.end("no code");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ code, client_id: E.YT_CLIENT_ID, client_secret: E.YT_CLIENT_SECRET, redirect_uri: redirect, grant_type: "authorization_code" }),
  });
  const d = await r.json();
  if (!d.refresh_token) {
    res.end("Failed: " + JSON.stringify(d));
    log("failed", d);
  } else {
    setEnv("YT_REFRESH_TOKEN", d.refresh_token);
    res.end("YouTube connected. You can close this tab.");
    log("saved YT_REFRESH_TOKEN to pipeline/.env");
  }
  server.close();
});
server.listen(PORT, "127.0.0.1", () => {
  log("Open this URL and sign in with the channel's Google account:\n" + url);
  exec(`xdg-open '${url}'`);
});
