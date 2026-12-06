// Public pages Google and Meta require for the OAuth / app review: homepage, privacy policy, terms, data deletion.
const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>
:root{--bg:#0f1220;--fg:#e8e9f0;--mut:#a3a7bd;--acc:#63f3ff}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:720px;margin:0 auto;padding:48px 16px 64px}
h1{font-size:28px;line-height:1.2;margin:0 0 8px}h2{font-size:19px;margin:32px 0 8px}
p,li{color:var(--mut)}a{color:var(--acc)}nav{margin-top:40px;font-size:14px;color:var(--mut)}nav a{margin-right:16px}
</style></head><body><main>${body}
<nav><a href="/">Home</a><a href="/privacy">Privacy policy</a><a href="/terms">Terms</a><a href="/data-deletion">Data deletion</a></nav>
</main></body></html>`;

const CONTACT = `Instagram <a href="https://www.instagram.com/thetownfile/">@thetownfile</a> (direct message)`;

export const PAGES: Record<string, string> = {
  "/": page(
    "Town Files Studio",
    `<h1>Town Files Studio</h1>
<p>Town Files Studio is a private publishing tool used only by the creator of <b>The Town Files</b> (YouTube) and
<b>@thetownfile</b> (Instagram) to publish the original animated series <i>The Last Formula</i>.</p>
<h2>What it does</h2>
<ul><li>Uploads the creator's own finished episodes to the creator's own YouTube channel and Instagram account.</li>
<li>Schedules each post for a time the creator approves, after the creator reviews it.</li>
<li>Reads the creator's own channel and account analytics so the next episodes can be improved.</li></ul>
<p>It is not a public service: nobody else can sign in or connect an account.</p>`,
  ),
  "/privacy": page(
    "Privacy policy · Town Files Studio",
    `<h1>Privacy policy</h1><p>Last updated: 23 November 2026</p>
<p>Town Files Studio ("the tool") is operated by the creator of The Town Files for their own channel and account only.</p>
<h2>Data the tool accesses</h2>
<ul><li><b>YouTube</b> (through YouTube API Services): uploading videos, setting thumbnails and publish times, and reading
analytics (views, watch time, audience retention) of the creator's own channel.</li>
<li><b>Instagram</b> (through the Instagram API): publishing Reels and reading insights and comments of the creator's own account.</li></ul>
<h2>How it is used and stored</h2>
<ul><li>Data is used only to publish the creator's videos and to analyse their performance for the creator.</li>
<li>Access tokens are kept as encrypted secrets on the tool's server and in a private file on the creator's computer.</li>
<li>Analytics and comment data are stored privately on the creator's computer. Video files are kept on the server only until they are published (at most 7 days).</li>
<li>No data is sold, shared with third parties, or used for advertising.</li></ul>
<h2>Google and YouTube</h2>
<p>The tool uses YouTube API Services. By using it you agree to the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>;
see also the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>. Access can be revoked at any time at
<a href="https://myaccount.google.com/permissions">Google security settings</a>.</p>
<h2>Contact</h2><p>${CONTACT}.</p>`,
  ),
  "/terms": page(
    "Terms · Town Files Studio",
    `<h1>Terms of use</h1>
<p>Town Files Studio is a private tool for the creator of The Town Files. It is not offered to the public and no one else may use it.</p>
<p>Use of YouTube features is subject to the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>, and use of Instagram
features to the <a href="https://help.instagram.com/581066165581870">Instagram Terms of Use</a>.</p>
<p>Contact: ${CONTACT}.</p>`,
  ),
  "/data-deletion": page(
    "Data deletion · Town Files Studio",
    `<h1>Data deletion</h1>
<p>The tool only stores data about the creator's own accounts. To remove it:</p>
<ul><li>Revoke the tool's access in <a href="https://myaccount.google.com/permissions">Google security settings</a> and in Instagram
under Settings → Apps and websites.</li>
<li>Ask for deletion of any remaining data via ${CONTACT}; it is deleted within 30 days.</li></ul>`,
  ),
};
