# VIRAL PLAN: how we get Reels pushed (owner, 2026-11-30)

The NPC story was deleted, and we start fresh on @thetownfile. This plan sets the format, how each reel is built, how hooks are tested, the posting system and the decision rules.

It's built from three sources:
- What Instagram has said publicly about ranking.
- Our own insights: TLF 1–15 and NPC Parts 1–4.
- The reels we measured from the accounts that are winning now (`references/competitors/2026-11-30/ANALYSIS.md`).

It isn't secret knowledge. It's a system for running fast, measured tests against the signals Instagram says it ranks on.

---

## 1. How the machine decides (what we're optimising)

1. **Every reel is an audition for strangers.** 99.8% of our reach is non-followers.
   - Instagram first shows a new reel to a small test batch. It widens to bigger batches only if that batch reacts better than similar reels did.
   - A reel that stalls in the first wave is dead within about 3 hours.
   - Our TLF hits reached 1,600–2,100 views in 3–4 h. NPC Part 1 got 681.
2. **The three signals Instagram names publicly** (Mosseri, January 2025, still current):
   - **Watch time**, including the 3-second hold and completion.
   - **Sends per reach**: DMs to friends. This is the strongest lever for reaching non-followers.
   - **Likes per reach.**
   - Comments, follows from the reel, and replays add on top.
3. **Ratios, not totals.** 20 sends from 500 viewers beats 50 from 10,000. A small account can win on day 1.
4. **Originality and eligibility.**
   - No watermarks, no reposted clips, no pure "comment YES for Part 2" bait.
   - A vote has to be a real story choice that changes the next episode.
5. **The account gets classified by topic.** Posting the same kind of story every day trains Instagram on who to test us on. Switching genres resets that.

## 2. Targets (our scoreboard)

The daily report (`ig-report.mjs` → `insights.mjs`) judges every reel against these:

| Metric | Dead | OK | Push it |
|---|---|---|---|
| Views at 3 h | < 500 | 500–1,500 | > 1,500 |
| Average watch (% of length) | < 35% | 35–50% | > 50% |
| Likes per 100 reached | < 4 | 4–8 | > 8 |
| Sends per 1,000 reached | < 3 | 3–10 | > 10 |
| Comments per 100 likes | < 1 | 1–3 | > 3 |

- The skip rate (how many swipe away in the first 3 s) only shows in the app's Insights, not in the API. The owner checks it on the first day of every new series.
- The goal is to hold more than 60% of viewers past the 3-second mark.

## 3. The format: a daily interactive series

**"Day N/30. You decide what I do."** One episode a day, 60–100 s. Each episode ends with a 2–3 option vote, and the next one opens with the result.

Why: the two fastest growers we measured both use it.
- freshjourneytime went from 0 to 27k followers in 13 days.
- what_if_survival has a 38k median.
- Both get 4–5 comments per 100 likes; the non-voting accounts get 0.3.
- Votes also give people a reason to send the reel ("which would you pick?").

**Concept rules** (the concept is the biggest single lever: thetownrules' hits and flops were built identically):
- **A known rule plus its break, in one line**, understood in 2 seconds with no backstory. Example: "Grandma counts us every night. Tonight there were six." A flop pattern: an odd image with no rule broken.
- **You can draw it.** The break has to be visible in the first frame, so the sound isn't needed.
- **A clock and lethal stakes**, ideally on the viewer: "your universe goes with mine", "your home".
- **Room for 30 days of choices**, with each day a self-contained situation plus a choice.

**Concept candidates** (the owner picks one, or asks for more):
1. **"Everyone has a number over their head: the day they die. Mine just changed to TODAY."** Every day he dodges death; you vote how.
2. **"My town has one rule: never open the door after three knocks. Tonight there were four."** Every day a new knock and a new visitor; you vote: open, hide or run.
3. **"The school elevator has a button nobody can see. Floor 0. I pressed it."** Every day a new floor with its own rules; you vote which door.

Keep the faces, the toon look and the narrator voice we already have (the craft already matches the winners; see the analysis).

## 4. Anatomy of one episode

| Time | What's on screen | Rule |
|---|---|---|
| 0–1 s | **The rule being broken, as a picture**: the number turning to TODAY, the fourth knock, the button lighting up. A big close-up of a face with strong emotion, plus the thing itself | No calm faces, no wide establishing shots, no logo |
| 0–5 s | **Stakes banner** at the top, 3–6 words ("DIES TODAY · DAY 3/30"), plus a progress bar | Stays until 5 s, above the word captions |
| 1–3 s | One spoken line: rule, break and stake together | The first word starts at 0.0 s |
| 3–10 s | From Day 2 on: "Yesterday you voted ___. So I ___." Then straight into the situation | No world tour, no name or age intro |
| Every 8–10 s | A turn: a new threat, a reveal, a wrong guess | One shot per sentence, a gentle push-in (owner's camera taste) |
| ~70% | The twist that makes the vote hard | |
| Last 6 s | **The vote card**: 2–3 vivid options with numbers, plus the stake ("If I'm wrong, ___"), plus "Comment 1, 2 or 3" | The last line leads back to the first frame, so the reel loops |

- Pace: about 200 wpm (the winners run 196–216).
- Captions: the stakes banner plus one-word captions at the top (1440).
- Sound: a music bed plus quiet SFX (the NPC-review levels).

## 5. The hook-testing machine (trial reels)

Instagram's publishing API has supported **trial reels** since 2025-12-03: `trial_params: { graduation_strategy: "MANUAL" | "SS_PERFORMANCE" }` on `POST /<IG_ID>/media`, REELS only. Trial reels go to non-followers only.

For each episode:
1. Render the episode once, plus **3 openings** (the first 3–5 s differ: a different first image, banner text and first line). Render only the openings and splice them onto the shared body. That's cheap.
2. Post the 3 versions as trial reels, staggered 20–30 min apart, early in the day.
3. At about 4 h, `insights.mjs` compares the 3-hour views, average watch and likes per reach.
4. Post the winner as the main reel at the slot, or graduate it with `SS_PERFORMANCE`.
5. Record what won (first image, banner wording, first line) in `pipeline/LESSONS.md`. After 10 episodes we'll know which kinds of opening work for this audience.

Caps: about 20 trial reels a day through the API (an unofficial figure). We use 3.

## 6. The posting system

- **One main episode a day at 22:30 IST (17:00 UTC).** That's US midday, the slot thetownrules opens with. Keep it fixed for 14 days, then test 20:30 IST.
- **Caption**:
  ```
  <Rule + break, one line> · Day N/30 <emoji>

  New here? <one-line premise with the clock>.
  Yesterday you voted <X>.

  What would you do? Comment 1, 2 or 3 👇

  #<5 tags: 2 broad, 3 genre>
  ```
- **The first hour matters.**
  - The owner replies to the first 10–20 comments. The bot can draft replies.
  - Pin a comment under 60 characters that counts the votes so far.
- **Profile**:
  - The bio states the premise and "You vote every day 🗳️".
  - Pin Day 1, the latest episode and a 30-second recap reel ("New here? Days 1–7 in 30 seconds"), because profile visits convert into follows.
- **YouTube Shorts** gets the same file at the same time. It's free extra reach and the votes work there too.
- **Recap and special reels** (weekly, or at follower milestones) give new followers a way in.

## 7. Decision rules (no dead series)

- **Kill rule:** if Days 1–3 all finish under 1,500 views at 24 h and their winning hooks are still in the "Dead" column, drop the concept and launch the next candidate as a new Day 1. A fresh Part 1 resets the ceiling (thetownrules data).
- **Scale rule:** if a reel goes over 5× our median at 24 h:
  - Make the next episode inside 24 h.
  - Post a second hook version of the hit episode as a trial reel 2 days later.
  - Mention the milestone in the next caption.
- **Never change two things at once.** Each week has one test variable: the slot, the banner style, the opening type or the length.
- **Weekly review (Mon/Thu engine review):** the scoreboard, what won in the hook tests, a re-run of the competitor scan (`scripts/ig_competitor.mjs`), and one change for next week.

## 8. What we never do

Bought followers or views, engagement pods, follow/unfollow, reposted clips, fake votes, or deleting and reposting the same video (Instagram flags duplicates). Deleting flops is fine, but don't re-upload the identical file. Re-cut it first.

## 9. Build list (engine and pipeline)

1. **Stakes banner, progress bar and vote card** as shared engine components (`src/engine/`), opt-in per episode.
2. **Opening variants**: render N openings plus one body and splice them (`scripts/render_chunks.sh` already renders frame ranges).
3. **Trial reels in the autopost**: `push.mjs` and the worker gain `trial: true` → `trial_params`, plus a winner-pick step that `insights.mjs` feeds.
4. **Vote counter**: read the episode's comments through the API, count 1/2/3 and write the result into the next episode's script prompt.
5. **Scoreboard targets** (section 2) in `insights.mjs` and the daily report.
6. **Series bible template**: the concept plus 30 days of situations, written about 3 days ahead so the votes really change the story.

## 10. First 14 days

| Day | Work |
|---|---|
| 0 (today) | The owner picks a concept. Build items 1, 3 and 5. Write Days 1–3 |
| 1 | Day 1: 3 trial openings in the morning, the winner at 22:30 IST. The owner checks the skip rate in the app |
| 2–3 | Days 2–3 with the vote result in the opening. Build item 4 (vote counter) |
| 4 | **Kill/keep check** (section 7) |
| 4–7 | Daily episodes. Build item 2 (opening variants) so the hook tests cost less |
| 7 | Recap reel "Days 1–7 in 30 s". First weekly review |
| 8–13 | Daily episodes, one test variable (the slot) |
| 14 | Review: keep the concept, or launch candidate #2 as a new Day 1 |
