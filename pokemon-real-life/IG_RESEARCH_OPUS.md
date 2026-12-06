# What Actually Works on Instagram Reels Right Now: Research, Formula and 3 Pitches

Research run 2026-12-06 (Opus). **Everything below is measured, not remembered.** Sources:
- **Instagram Graph API, Business Discovery** (`node scripts/ig_competitor.mjs <user> 60`), pulled 2026-12-06. It gives likes, comments, caption and date for the last 60 posts. It gives **no view counts**, so "likes" is the reach signal for competitors.
- **Our own account** (@thetownfile): per-reel insights in `pipeline/data/ig/2026-12-01.json`, `pipeline/data/stats/e*.json` and `pipeline/data/insights/2026-11-30.json`, plus a Business Discovery pull for the posts after 2026-12-01.
- **The 4 downloaded reference videos** (`pokemon-real-life/teardown/*/meta.json`), transcribed word by word with faster-whisper small.en for the exact hooks and the wpm.
- Raw JSON for every account: `/tmp/claude-1000/-home-developer--t3-projects-claude-videos/9ccbfce4-221c-4f2b-9cdc-9d810f749de9/scratchpad/ig/` (scratch: copy it if you want to keep it).

**Accounts that resolved** (public business/creator accounts): rival.bays, what_if_survival, freshjourneytime, thetownrules, zackdfilms, stick_storiess, thestorystix, my.story.animated, alanbecker, theodd1sout, javadoodles, nutshellanimations, illymation, tabbes, thetownfile (ours).

**Accounts that did not resolve:**
- **Ricks Clips has no findable IG business account.** `ricksclips` (39 followers) and `ricksclips3000` (32 followers) are unrelated personal accounts. `ricks.clips` and `ricksclipss` don't exist. Ricks Clips data is therefore from YouTube (the teardown metadata).
- **Not business accounts or invalid:** rivalbays, whatifsurvival (an unrelated prepper shop), zack.d.films, zackd_films, animatedstories, storytime.animated, daily.dose.of.toons.
- Web search turned up no verified list of IG "what if" animation accounts; the results were vendor blogs, so they aren't used as evidence.

---

## 1. The raw numbers

### 1.1 Competitors (reels in the last 60 posts)

| Account | Followers | Median likes | Max likes | Median comments | Comments ÷ likes | What it is |
|---|---|---|---|---|---|---|
| **rival.bays** | 74,856 (**0 → 72k in 3 days**) | 3,929 | **378,889** | 411 | **7.6 %** | Two-party clash; **the audience is a team** (IG vs YT), top comment picks the next mod |
| **what_if_survival** | 135,731 | **38,472** | 195,355 | 1,138 | 3.8 % | 2nd-person "what if it happened to **you**", binary choice every part |
| **freshjourneytime** | 27,152 (0 → 27k in ~19 days) | 962 | 58,908 | 34 | 4.7 % | Underdog, impossible stake, "Day N/30, you pick my training" |
| **thetownrules** | 14,898 | 250 | 77,601 | 3 | **0.3 %** | Narrated fantasy/horror stories (passive likes, almost no comments) |
| **zackdfilms** | 11.6 M | 70,842 | **456,776** | 377 | 0.8 % | 3D "what happens if / why" shorts |
| **stick_storiess** | 115,352 | 850 | 10,865 | 8 | 2.3 % | Career/identity POV, "tag the one who…" |
| thestorystix | 530,522 | 434 | 20,826 | 12 | 2.2 % | Relationship gags |
| **thetownfile (us)** | 39 | 64 | 147 | 1 | 3.4 % | TLF episodes, NPC and One Frame Ahead parts |

### 1.2 Each account's best and worst reels (the contrast is the lesson)

**rival.bays.** A huge launch, then fast decay:
| Date | Likes | Comments | Caption, line 1 |
|---|---|---|---|
| 12-01 (Ep 1) | **378,889** | **28,163** | "Two best friends. Two terrible cars. One gets crushed." / "Instagram, Vinny's BMW is yours. YouTube gets Marco's Corolla. Every like and comment adds cartoon money to your side, and the top comment picks the next mod." |
| 12-02 | 55,933 | 4,101 | "Instagram paid Vinny $3,706,900…" (names the commenters whose mods were built) |
| 12-03 | 15,350 | 1,683 | money totals + "razlikeswwe told Marco to steal from Instagram" |
| 12-04 | 3,929 | 242 | "cd090000 said put a black hole on YouTube's car…" + an A/B/C/D poll |
| 12-05 (final) | 1,388 | 58 | "Final episode…" |
| Meta posts ("Comment VINNY for the guide") | 47–1,737 | | reels with no story die |

**what_if_survival.** New arcs and new threats spike; the abstract premise is the floor:
| Date | Likes | Comments | Line 1 |
|---|---|---|---|
| 10-21 | **195,355** | 4,154 | "Part 1: the outbreak hits, the shutters drop, and at 2 AM someone knocks. Would you open the door? Comment OPEN or HIDE" |
| 11-08 | **132,482** | 2,794 | "98% of you made the deal. Then a hurricane brought a ship full of the dead… straight at your door." |
| 11-04 | **114,599** | 787 | "40 of the dead chased you off the pier. **But the dead can't swim.**" (a new setting, so a new arc) |
| 11-12 | 101,774 | 4,509 | "98% of you saved Jeffrey. Then the diver came down with no food… just a warning." |
| 10-28 | **10,207** (floor) | 380 | "This boy's blood is the only cure for the zombie virus, and 12 trucks are coming…" (an abstract deal premise) |
| 10-26 to 10-28 ("cure" arc) | 10–16k | | lore and bargaining, no physical threat to *you* |

**freshjourneytime.** Underdog plus stake; recap and promo reels die:
| Date | Likes | Comments | Line 1 |
|---|---|---|---|
| 11-17 (Day 1) | 46,019 | 1,181 | "If I lose ONE fight, my whole universe gets erased. **I'm out of breath after one flight of stairs.**" |
| 11-17 (Day 2) | **58,908** | **2,724** | "DAY 2/30, you voted, I ate it 🐉" + a 3-option vote |
| 11-21 (POV re-hook) | 31 | 1 | "POV: a god sneezes and picks YOU…" (a recap/promo of the series) |
| 11-21 (recap) | 24 | 6 | "You made me eat a dragon heart. Tame a phoenix…" |
| 12-03 (near finale) | 55 | 5 | decayed to nothing by Day 18 |

**thetownrules.** One concrete, personal image wins; an abstract world rule loses:
| Likes | Line 1 |
|---|---|
| **77,601** | "Grandma Counts Us Every Night. Tonight There Were Six" |
| **62,974** | "The Hero's Sword Chose the Villain" (irony in five words) |
| 59,968 / 55,471 | "The Failure Crest Part 3 / Part 2" |
| **46** | "The Black Sphere Is Eating Our Sky… Would you pull the lever?" |
| **18** | "My Night Job Has Seven Rules. One of Them Is a Lie" |
| **53** | "Every purchase prints its receipt UPSTAIRS" |

**zackdfilms.** Peril beats trivia, 6–24× on the same account:
| Likes | Comments | Title |
|---|---|---|
| **456,776** | **9,414** | "Trapped In A Car With No Brakes 😱" (2.1 % comments ÷ likes, 2.6× his average) |
| 248,981 | 627 | "The Potter And The Mug (fable)" |
| 180,803 | **4,574** | "How To Sneak Thanksgiving Into A Movie Theater" (a scheme, so people argue) |
| **19,025** | 76 | "Why Fewer Choices Sell More" (pure trivia) |
| 30,908 | 301 | "Why Revolving Doors Have Side Doors" (pure trivia) |

**stick_storiess.** Tribal identity drives tags and shares; generic office jokes flop:
| Likes | Line 1 |
|---|---|
| **10,865** | "POV: you joined the Air Force and your three best friends didn't. Tag the one who filed the complaint." |
| 6,443 | "Four best friends. Four branches. One year. Nobody wins the argument." |
| 176–190 | "You replied all. To 4,000 people." / "Spotify Wrapped" / "outsourced performance review" |

### 1.3 The 4 reference videos (YouTube; Whisper transcripts)

| Video | Views | Likes | Length | Words | wpm | **First 5 seconds, word for word** |
|---|---|---|---|---|---|---|
| Ricks Clips, *How Mine Salting Worked* | **7,676,461** | 176,058 (2.29 %) | 61 s | 231 | 227 | "He loaded the shotgun with gold and fired it into the walls of the mine. His buddy just watches the gold…" |
| Ricks Clips, *The Prisoner Who Tunneled Into a Bank* | 1,258,977 | 22,676 (1.80 %) | 55 s | 218 | 237 | "He dug a tunnel under his prison cell, yet it didn't lead out to freedom. It came up right inside the vault of the bank across the street." |
| Ricks Clips, *Why Astronauts Can't Flush in Space* | 1,095,029 | 13,897 (1.27 %) | 61 s | 204 | 201 | "If you flush the toilet on a spaceship, you'll never make it back to Earth!" |
| Rival Bays, *Instagram Bought a Black Hole* (YT, Ep 4) | 349 | 13 | 51 s | 165 | 200 | "Marco's Corolla just got eaten by a black hole. That was my car." |

The shape all four share:
- **Sentence 1 is an absurd *action* or *result* that the viewer can't explain.** Never a topic, never "Did you know".
- **Sentence 2 widens the contradiction:** "yet it didn't lead out to freedom", "So we're shooting gold into a gold mine?"
- **The explanation is held back to the last 10–15 s**, and the explanation itself is a twist ("some prison guards figured out…", "the buyer pulls a stick of dynamite out of his suit").
- **Ricks Clips have no CTA, no "part", no recap**, and every video stands alone. That's 1.1–7.7 M views each on a 231k-sub channel.
- The YouTube heatmap on *Flush* bumps again at 50–59 s: people rewatch the reveal.

The Rival Bays YouTube copy got 349 views, against 379k likes for its IG launch. **The audience-as-team mechanic is an Instagram-comment mechanic.** It doesn't travel to YouTube.

### 1.4 Our own account (@thetownfile, 100 % non-follower reach)

| Reel | Views | Avg watch | Likes | Shares | Saves | Comments |
|---|---|---|---|---|---|---|
| TLF Ep 12 "A hundred giants knelt around my daughter." | **2,339** (best) | **65.3 s** | 146 | 5 | **12** | 1 |
| TLF Ep 2 "The crystal worked. That was the problem." | 2,162 | 51 s | 85 | **8** (best) | 2 | 0 |
| TLF Ep 5 "…who put a blade through this one's eye?" | 2,312 | 45.8 s | 102 | 1 | 5 | 1 |
| NPC v2 Part 1 "Nobody in my town remembers yesterday. Except me." + "Comment 1, 2 or 3" | 1,347 | 38.3 s | 61 | 4 | 4 | **5** |
| One Frame Ahead Part 1 "My camera only prints tomorrow. Tonight it printed me." | 558 | 31.5 s | 26 | 0 | 2 | 5 |
| NPC Part 2 "**You voted: find Ava.** Now there's a 10,000 coin bounty…" | **197** (worst) | 21.4 s | 6 | 0 | 0 | 3 |
| NPC 12-04 "**You voted: hand myself in.**…" | (likes only) | | 23 | | | 1 |
| One Frame Ahead Part 2 (12-06) | (likes only) | | 24 | | | 1 |

**Medians (TLF):**
- 1,914 views, 55 % completion, 50.9 s average watch.
- **Shares 4.7 / 1k views, comments 0.8 / 1k.**

**What our own data says:**
1. **The plateau is ~1.3–2.3k views per reel.** Our craft holds people: 45–65 s average watch on ~70 s reels is good. **The test batch just isn't expanding.** That happens when shares and comments per 1k views are low, and ours are 4.7 and 0.8.
2. **Every reel that opens on "You voted…" or "Part 2" died at 197 views and 6–24 likes.** It's the same pattern as freshjourneytime's recap reels (24–31 likes). A cold viewer has no context.
3. The "Comment 1, 2 or 3" endings raised comments (3–7 against ~1) but **didn't raise reach**. A numbered menu is a chore, not an opinion.
4. **Our best reel is a concrete, emotional picture with a parent's stake** ("giants knelt around my daughter"), not lore. Our worst TLF reels open on lore ("The light that keeps the city alive isn't mined", 883 views).

---

## 2. The formula: what Instagram pushes right now (measured)

### a) What gets pushed

**Length: 50–75 s.**
- The 7.7 M Ricks Clips video is 61 s at 227 wpm; the Rival Bays episodes are 51 s; zackdfilms are ~60 s.
- Our longest average watch (65–69 s) came on ~70 s reels, so length isn't what hurts us.
- **Aim for 240–245 words at 210 wpm, about 69–70 s.** Stay under 90 s, which the trade press says is the cap for non-follower recommendation (still to verify).

**The 0–3 s hook is a result, not a premise.** Every top line starts mid-event, with a concrete noun, an action verb, and something that doesn't make sense yet:
- "He loaded the shotgun with gold…"
- "Marco's Corolla just got eaten by a black hole."
- "Trapped in a car with no brakes."
- "Tonight there were six."

The picture at frame 0 *is* that sentence.

**The second line widens the gap or names the stake for "you"/"me":**
- "yet it didn't lead out to freedom"
- "I'm out of breath after one flight of stairs"
- "One gets crushed"

**What makes people comment:**
- **Give the viewer a side or a say, not a menu.** Rival Bays got 28,163 comments (7.4 % of likes) when *the platform itself* was cast as a team and the top comment became canon, with the commenter named in the next episode.
- what_if_survival got a median 1,138 comments from a **one-word binary** in CAPS (OPEN or HIDE, FIGHT or GIVE IT UP).
- **Our "Comment 1, 2 or 3" menus got 5.** A numbered menu asks for work; a side or a one-word gut call asks for identity.

**What makes people share:**
- **Identity and tribe:** "your three best friends didn't" (10.9k, stick_storiess's best), siblings, cars vs cars.
- **"Watch this with someone":** a car with no brakes.
- **The clever reveal people want to show someone:** Ricks Clips' 1.8–2.3 % like rate on YouTube.

**Why pure trivia flops:**
- Zack's "Why Fewer Choices Sell More" got 19k likes against his 70.8k median and 457k for peril.
- thetownrules' abstract rule-premises got 18–53 likes against 77.6k for one concrete personal image.
- what_if_survival's "cure deal" arc got 10k against a 38k median.
- Information without a person in danger, or a mystery that pays off, gives nobody a reason to finish, comment or send it.

**Why the series decay matters:**
- Every serial account decays after its launch: Rival Bays went from 379k to 1.4k in 5 days, freshjourneytime from 59k to 55 by Day 18.
- The **spikes are always a fresh Part-1-style hook**: what_if_survival's new settings ("the dead can't swim" 115k, "a hurricane brought a ship" 132k).
- **So each reel must open like a pilot.** This confirms the owner's 2026-12-01 standalone rule. Continuity lives in the caption, never in line 1.

### b) Hook patterns, with the best measured example of each

| # | Pattern | Formula | Best real example (metric) |
|---|---|---|---|
| 1 | **Absurd act, reason withheld** | "[Person] did [insane thing], and [it was the smart move / it wasn't for what you think]." | "He loaded the shotgun with gold and fired it into the walls of the mine." **7.68 M views** |
| 2 | **Forbidden mundane act = deadly** ("one rule") | "If you [everyday action] in [place], you'll never [survive / get home]." | "If you flush the toilet on a spaceship, you'll never make it back to Earth!" **1.10 M views, 748 comments** |
| 3 | **Relatable object or scenario turned deadly** | "[Ordinary thing] + [one thing gone wrong]." | "Trapped In A Car With No Brakes" **456,776 likes, 9,414 comments** |
| 4 | **Interactive stake: the audience is a team** | "Two [people]. Two [bad things]. One gets [crushed]. Instagram, [X] is yours." | rival.bays Ep 1 **378,889 likes, 28,163 comments, 0 → 72k followers in 3 days** |
| 5 | **What if it happened to you** + binary | "[Disaster]. At [2 AM], [specific threat]. [WORD] or [WORD]?" | what_if_survival Part 1 **195,355 likes**, median 38k |
| 6 | **Underdog with an impossible stake** | "If I lose ONE [x], [everything] is erased. [Comically weak fact about me]." | freshjourneytime Day 1/2 **46k / 59k likes, 0 → 27k followers** |
| 7 | **Irony in a title** | "[Sacred thing] chose/did [its opposite]." | "The Hero's Sword Chose the Villain" **62,974 likes** |
| 8 | **Two-party clash** | "Two [best friends / brothers]. One [prize]. Loser [punishment]." | rival.bays; stick_storiess "Four best friends. Four branches." **6.4k** |

**Saturated, so avoid them:** the creepy knock, the doppelgänger, "there are six", "Dad locks every door" (all owner-rejected), plus "You voted…" and "Part N" openings (197 views on our account).

---

## 3. The three pitches

All three follow the house rules:
- One narrator.
- Line 1 = a result or absurd act that a cold viewer gets with zero context.
- No spoken "comment below". The question is implied by the cliffhanger and asked in the caption.
- About 245 words, about 70 s at 210 wpm.
- Gentle camera pushes, ~2 s+ shots.

### Pitch A: "IT BECOMES WHAT IT EATS" (Pokémon-in-real-life, rebuilt)

**The idea:** monster eggs wash up on every beach on Earth. Each creature follows one rule: **whatever it eats, it becomes.** A kid's harmless fuzzball eats a phone charger. Each episode it eats something new; **the top comment picks what it eats next.**

**Hook stack:**
- #2 forbidden act with a deadly rule.
- #3 relatable object turned deadly (a phone charger everyone owns).
- #4 the top comment becomes canon (Rival Bays' 7.6 % comment engine).

**Why it beats an average reel:**
- The old draft opened on a premise ("If Pokémon woke up in real life tomorrow…"), which is a topic, the losing shape.
- This opens on a *result* with a household object, and the one-line rule makes it instantly playable: every viewer has an answer to "what would yours eat?"
- **Open-ended comments are easy and fun:** "feed it a fire extinguisher", "feed it the cat". That's exactly the Rival Bays loop, where commenters get named in the next episode.

**IP note:**
- The creatures are **original** (no Pikachu, no Pokémon name in the narration or on screen).
- A named-Pokémon version carries Nintendo/TPC takedown risk on IG, and this project builds original designs rather than recreating existing games' characters.
- The *collect, hatch, evolve* fantasy is what made the idea appealing, and that stays.

**First 5 seconds:**

| Time | Picture | Banner | Spoken |
|---|---|---|---|
| 0.0 s (frame 0) | A kid's dark bedroom. A hamster-sized gray fuzzball on the bed, **a chewed phone charger hanging from its mouth**, every hair standing up and crackling blue-white. The bedside lamp flickers in time with its breathing. The kid's hand is frozen mid-reach. | **`MONSTERS ARE REAL · RULE: IT BECOMES WHAT IT EATS`** | "My monster ate a phone charger, and now it's the most dangerous thing in my town." |
| 3.0–5.0 s | Slow push into its eyes, which go white-hot | (same) | "Last week, eggs washed up on every beach on Earth." |

**Part 1 script** (`script.txt`-ready, first-person kid narrator; 242 words, 69.1 s at 210 wpm):
```
My monster ate a phone charger, and now it's the most dangerous thing in my town.

Last week, eggs washed up on every beach on Earth. Mine hatched in my backpack, in the middle of math. A gray fuzzball, the size of a hamster. Everybody said they were harmless.

Then we learned the rule. Whatever a monster eats, it becomes. Jake fed his a firecracker. Now it sneezes sparks, and nobody sits near him at lunch. A girl in Ohio fed hers ice cream, and her whole street froze solid.

So I had a plan. I'd feed mine something safe. Lettuce. A soft, boring, lettuce monster.

But that night, I fell asleep with my phone charging.

I woke up to the smell of burning plastic. The charger was gone, bitten clean through, still plugged into the wall. And my fuzzball was glowing. Every hair stood straight up, and the lamp flickered every time it breathed.

I reached for it. Every light on my street went out at once.

Car alarms went off, one by one, all the way down the road. Mom screamed from the kitchen. The fridge was dead. The neighbor's garage door kept opening and closing by itself.

And my monster just sat there, purring, staring at the wall socket like it was dessert.

Because the rule has a second half nobody told us. They never stop being hungry.

And tonight, it's staring out my window at the power plant.
```

**Caption** (the comment trigger lives here, not in the voice): `It becomes whatever it eats. What should mine eat next to stop it? 👇 Top comment happens.`

**The loop:** the next reel opens on the *result* of the top comment ("My monster ate a fire extinguisher, and now it snows indoors."), never "You voted…".

---

### Pitch B: "LOSER SLEEPS IN THE GARAGE" (original IG-native series #1: highest share and comment potential)

**The idea:** two brothers, one house rule. **Whoever has the better room on Sunday keeps the big bedroom; the loser sleeps in the garage.**
- **Instagram funds the older brother (Max, the narrator). YouTube funds Theo.** It's the same platform-as-team casting that took Rival Bays from 0 to 72k followers in 3 days, moved from cars to the most universal rivalry on earth: **siblings**.
- Every upgrade escalates absurdly, and the top comment picks the next one.

**Hook stack:**
- #8 two-party clash.
- #4 interactive stake: the platform is a team.
- #1 absurd result first.

**Why it beats an average reel:**
- **Comments:** viewers are *cast* onto a side in the first 3 s. That was 28,163 comments on Rival Bays Ep 1, 7.6 % of likes, which is 10× our rate.
- **Shares:** "send this to your brother/sister" is the identity-tag pattern behind stick_storiess's best reel (10,865 likes against an 850 median). Sibling rivalry works in every country and every age group, unlike cars.
- **The comic gag ending** is the "funny character gag ending" the owner liked.

**Risk, from the data:**
- Rival Bays decayed from 379k to 1.4k in 5 episodes.
- The fix: each episode opens on a new absurd *result* ("Theo's room has a shark in it now."), never a recap, and the arc is capped at 5 episodes.
- **Owner rule check:** "Instagram, you're paying for my room" is the *premise*, not a request to comment, but it's the closest any of the 3 pitches comes to a spoken CTA. Variant: drop the last two sentences of the voice and keep the teams only on the banner.

**First 5 seconds:**

| Time | Picture | Banner | Spoken |
|---|---|---|---|
| 0.0 s (frame 0) | A cutaway of a two-storey house. Upstairs: **a bubbling hot tub in a kid's bedroom**, the little brother in sunglasses and floaties. Downstairs, directly under it: the narrator in bed, staring at a **sagging, dripping ceiling** right above his face. | **`INSTAGRAM = MAX · YOUTUBE = THEO · LOSER SLEEPS IN THE GARAGE`** | "My little brother put a hot tub in his bedroom. His bedroom is directly above mine." |
| 3.0–5.0 s | A drip lands on the narrator's forehead. Slow push. | (same) | "It started with one rule." |

**Part 1 script** (first-person, Max; 241 words, 68.9 s at 210 wpm):
```
My little brother put a hot tub in his bedroom. His bedroom is directly above mine.

It started with one rule. Dad said whoever has the better room on Sunday keeps the big bedroom. The loser sleeps in the garage, next to the lawnmower and the spider.

So Theo got a TV. I got a bigger TV. He got a mini fridge. I got a vending machine, the kind that drops two bags of chips if you kick it right.

Then Theo found Grandpa's credit card.

On Tuesday, a crane parked in our driveway. On Wednesday, Theo had a disco floor. On Thursday, a trampoline so big he bounced straight through the ceiling into the attic.

I had forty dollars and a lava lamp.

So I did the only smart thing. I sat on my bed, I looked at the ceiling, and I waited. Because Theo forgot one thing. Our house is a hundred years old.

On Friday night, the plumber came. He filled the hot tub with four hundred gallons of water. He looked down at the floor. Then he very quietly left.

At two in the morning, I heard the first crack. By three, my lava lamp was floating.

Now Dad says the judging is still on Sunday, and somehow, the room with a hot tub in it is winning. And it's mine.

So it's not up to us anymore. Instagram, you're paying for my room. YouTube got Theo.
```

**Caption:** `Two brothers. One big bedroom. Loser sleeps in the garage. Instagram, Max is yours. What goes in his room first? Top comment gets built. 👇`

**Loop:** Ep 2 opens on the result of the top comment, with the commenter credited in the caption, the way Rival Bays named its commenters: "Instagram bought me a shark. Theo's hot tub was never safe again."

---

### Pitch C: "THE QUIET REASON" (original IG-native series #2: high-retention mystery twist)

**The idea:** each reel is one standalone fictional story built the Ricks Clips way.
- Someone does something that looks insane.
- Everyone around them mocks it.
- The stakes rise.
- **The last 12 seconds reveal the clever reason.**
- No parts, no CTA, no recap: every reel is a pilot. It fits the owner's 2026-12-01 standalone rule and the "everyday thing exposed + clever ending" taste.

**Hook stack:**
- #1 absurd act, reason withheld (the 7.68 M-view pattern).
- #7 irony.
- Retention comes from the unanswered "why?" opened in sentence 1 and closed at about 60 s.

**Why it beats an average reel:**
- **It's the most repeatable format in the data:** Ricks Clips got 1.1–7.7 M views per video on a 231k channel, with no series dependency, so it never decays like Rival Bays and freshjourneytime did.
- Watch time is protected because the payoff is held back.
- Share trigger: "you have to see why", sent to a friend.
- Comment trigger: people argue whether it would work, as on "How To Sneak Thanksgiving Into A Movie Theater" (4,574 comments).
- Trivia flops because it *starts* with the answer. This hides the answer behind a person and a risk.

**First 5 seconds:**

| Time | Picture | Banner | Spoken |
|---|---|---|---|
| 0.0 s (frame 0) | A dim prison corridor at midnight. An old warden kneels and opens a small wooden box; **a gray rat runs out into the cell block**. Two young guards behind him stare at each other. | **`HE WANTS THE RAT TO GET OUT · WHY?`** | "Every night, a prison warden lets a rat loose inside his own prison." |
| 2.6–5.0 s | The rat vanishes into the dark between the bars. Slow push on the warden's calm face. | (same) | "And the only night he panics is the night it doesn't come back." |

**Part 1 script** (third person, present tense; Ricks Clips' 201–237 wpm range; dialogue under 15 %, tagged; 243 words, 69.4 s at 210 wpm):
```
Every night, a prison warden lets a rat loose inside his own prison. And the only night he panics is the night it doesn't come back.

This prison hasn't lost a man in forty years. But every night at midnight, the old warden kneels, opens a little wooden box, and lets the same gray rat run into the dark.

Then he sits by the gate with his coffee, and waits.

The new guard thinks he's lost his mind. Finally he asks, "Sir, what are you doing?" The warden just says, "Counting."

Every morning, the rat comes back through the same crack by the gate. And every morning, the warden smiles and puts it back in its box.

Until one night, it doesn't come back.

The warden puts down his coffee. He grabs the new guard and walks straight to cell forty-one. Two men asleep. Nothing on the walls. Nothing on the floor.

But the warden doesn't look at the prisoners. He kneels by the toilet and presses his cheek to the cold concrete. And he feels it. A breeze.

You see, a rat in the dark always runs toward fresh air. For forty years, the only fresh air in here came through that one crack by the gate.

So the night his rat found somewhere better, someone had dug all the way outside.

The warden lifts a loose tile. And there's his rat, sitting at the mouth of the tunnel, waiting for him.
```

**Caption:** `He wanted the rat to escape. 🐀 Would this actually work?` (it invites argument without asking for engagement)

**Next 4 cold opens in the same format** (each a standalone pilot):
- "A bakery throws away its best bread every night, and it's the reason it's never been robbed."
- "A lighthouse keeper turns his light off in every storm, and the ships thank him for it."
- "A farmer pays a kid a dollar a day to throw rocks at his scarecrow."
- "A bank leaves one vault unlocked on purpose."

---

## 4. Recommendation

1. **Run all three as trial reels first.** It's the same 22:30 IST / 04–10 IST window and the same build, but each takes about 70 s of production. Judge on **shares and comments per 1k views at 24 h**, against our baseline of 4.7 and 0.8, not on likes.
2. **What to expect:**
   - **C is the safest backbone.** It's standalone and repeatable with no decay, so it can be the daily format.
   - **B has the highest ceiling** (the Rival Bays curve), but it burns out in about 5 episodes, so run it as a capped 5-episode event.
   - **A is the user's idea rebuilt on the winning hook.** Pick it if the comment loop (what it eats next) pulls more than 5 comments per 1k views on Part 1.
3. **Never open a reel with "You voted", "Part N" or a recap.** On our account that is measured at 197 views and 6–24 likes.
4. **Caveats:**
   - Business Discovery gives no competitor views; likes are the proxy.
   - The Ricks Clips numbers are from YouTube, because no IG account was found.
   - Our own sample is 22 reels on a 39-follower account.
