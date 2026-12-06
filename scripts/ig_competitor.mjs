// Read a public Instagram business account through our own token (Business Discovery): followers, post count, every reel's caption, likes, comments, date. No view counts. usage: node scripts/ig_competitor.mjs [username] [limit] > out.json
import { E } from "../pipeline/local/lib.mjs";
const G = E.IG_GRAPH || "https://graph.facebook.com/v23.0";
const user = process.argv[2] || "thetownrules", limit = Number(process.argv[3] || 60);
const f = `business_discovery.username(${user}){username,name,biography,followers_count,follows_count,media_count,media.limit(${limit}){caption,like_count,comments_count,timestamp,media_product_type,permalink}}`;
const q = new URLSearchParams({ fields: f, access_token: E.IG_TOKEN });
const d = await (await fetch(`${G}/${E.IG_USER_ID}?${q}`)).json();
console.log(JSON.stringify(d.error ? d : d.business_discovery, null, 1));
