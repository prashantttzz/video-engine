# If Pokémon Were Real: 3-part series (scripts + cue sheets)

Rewrite, 2026-12-06. Replaces the rejected "Day One / The Price / Choose" draft.

**Why the old draft failed:** it never said what the video was about. It opened on "At 6:00 AM, a Pikachu bit an Ohio power line" and went on to a list of unconnected disasters in different places (Tokyo, Atlanta, I-80, California). A cold viewer got no premise, no stake and no reason one event led to the next.

**What this draft does instead** (built to `pipeline/VIRAL_PLAN.md` §3–4):
- **Line 1 states the premise and the stake together**, so a stranger understands it in 2 seconds: *"If Pokémon woke up in real life tomorrow…"* followed by why it ends badly.
- **One chain of causes per part.** Every sentence is caused by the one before it ("…so…", "…but…", "that is the mistake"). There is no "meanwhile, elsewhere".
- **One home place.** Part 1 starts and ends on the same quiet street. Part 2 ends on the cages that Part 3 opens. Part 3 ends back on that street, on the same pole and Pikachu, which pays off the whole series.
- **Every part ends on the next part's hook.** Part 1 ends on Gengar, which Part 2 opens on. Part 2 ends on the pale thing over the crater, which is Part 3's hook.

| | Title | Stakes banner (0–5 s) | Words (`wc -w`) | Length at 210 wpm | Shots |
|---|---|---|---|---|---|
| Part 1 | **Cute Would Break Us First** | `IF POKÉMON WERE REAL · PART 1` | **205** | 58.6 s | 15 |
| Part 2 | **Humanity's Fatal Mistake** | `IF POKÉMON WERE REAL · PART 2` | **202** | 57.7 s | 15 |
| Part 3 (Finale) | **Earth Changed Hands** | `IF POKÉMON WERE REAL · FINALE` | **204** | 58.3 s | 16 |

**Checks run on the three narration blocks below:**
- **Word counts:** `wc -w` gives 205 / 202 / 204. "half-ton" and "sixty-one" each count as one word.
- **Point of view:** `grep -iwE "you|your|yours|i|we|our|us|me|my|mine"` finds nothing. The narration is third person only, with no dialogue.
- **Rate:** 210 wpm is the overall rate with pauses included, which is what `voice_build.py --wpm 210` aims for.
- **Cue times:** these are planning times, worked out from each shot's word position. Re-time every cut from `beats.json` (`guideShots`) after the voice build.
- **Shot length:** every shot runs at least 1.8 s. The shortest are Part 1 #12 (2.0 s), Part 2 #3 and #9 (2.3 s) and Part 3 #7 and #12 (2.3 s).

**Voice:** run `voice_build.py … --wpm 210`. It joins the short punch sentences ("Then the town. Then the county.") into units of 6 words or more by itself. Don't split them by hand. Delivery per unit: the hook is **punch**, the chain is **brisk**, and the ends of the turns ("That is the mistake.", "For free.", "It never comes.") are **reveal**, with an emphasis word on each.

---

## PART 1: "CUTE WOULD BREAK US FIRST"

### 0–5 s hook
| Time | Words | Picture |
|---|---|---|
| 0.0–3.7 s | "If Pokémon woke up in real life tomorrow, nobody would run from them." | **First frame:** a big close-up of a delighted kid, mouth open in a laugh, face lit by a phone screen. Over the kid's shoulder, sharp, a Pikachu on a power pole has its teeth in the cable, with sparks spraying. Banner `IF POKÉMON WERE REAL · PART 1` plus a progress bar. |
| 3.7–7.1 s | "That is exactly why the cute ones would break the world first." | Push into the Pikachu: the cute face, cheeks crackling, pupils narrowing to a hungry stare. |

### Narration (`script.txt`-ready): 205 words
```
If Pokémon woke up in real life tomorrow, nobody would run from them. That is exactly why the cute ones would break the world first.

It starts on one quiet street. At sunrise, kids rush outside to film a Pikachu on a power pole. They think it is a pet. It is a wild animal, starving for electricity.

It bites the line like a salt lick. The transformer explodes. The street goes black. Then the town. Then the county.

With the power dead, the water pumps die too. Next door, a Charmander crawls under a parked car to nap. Its tail burns at a thousand degrees. The car goes up. Then the dry hill behind it.

With dry hydrants, firefighters call in water planes. But the sky already belongs to Pidgeot. One smashes an airliner's windshield. Every flight is grounded.

Now only trucks can bring food. But a half-ton Snorlax falls asleep across the highway. By night, every grocery shelf is empty.

So people do the only thing left. They lock the doors, kill every light, and hide in the dark.

That is the mistake. Darkness wakes the Gengar. And Gengar feed on body heat.

On that quiet street, a bedroom window starts to frost.
```

**Cause chain:** people treat them as pets → the Pikachu eats the power → the blackout kills the water pumps → a Charmander's fire can't be put out → water planes are needed, but the Pidgeot own the sky → flights grounded, so only trucks carry food → Snorlax blocks the trucks → empty shelves, so people hide in the dark → the dark feeds Gengar → the same street freezes.

### Cue sheet: 15 shots
| # | Time | Line | On screen | Camera | SFX | Caption punch |
|---|---|---|---|---|---|---|
| 1 | 0.0–3.7 | "If Pokémon woke up…" | Kid's laughing face lit by the phone; behind, a Pikachu biting the cable on a pole, sparks | Gentle push past the kid's cheek toward the pole | phone camera *bloop*, electric crackle, kid giggle | **REAL LIFE** · RUN |
| 2 | 3.7–7.1 | "That is exactly why…" | Pikachu close-up: cute face, cheeks arcing, pupils narrow | Slow push-in, lands on its eyes on "break" | crackle swells, low sub hit on "first" | **CUTE** · BREAK |
| 3 | 7.1–12.6 | "It starts on one quiet street…" | **Home street** at blue dawn: lawns, a pole midway down, six kids in pyjamas run out holding phones up | Low wide that cranes down to kid height as they run past | birds, screen doors, running feet | QUIET STREET |
| 4 | 12.6–16.6 | "They think it is a pet…" | Phone-screen view (red REC dot, heart emojis) → screen drops, the real Pikachu: ribs showing, tongue licking the cable | Rack focus from the screen to the pole | phone chime, stomach growl, buzz | PET → **WILD** |
| 5 | 16.6–19.7 | "It bites the line like a salt lick…" | Macro: teeth through the insulation; the transformer on the pole bursts in a blue-white ball | Close-up, then a sharp shake on "explodes" | *crunch*, **BOOM**, sparks raining | **EXPLODES** |
| 6 | 19.7–22.6 | "The street goes black…" | Aerial over the street: windows die house by house, then the town, then the county grid to the horizon | Rise straight up as the darkness spreads outward | three power-down thunks, hum dies | BLACK · COUNTY |
| 7 | 22.6–28.3 | "With the power dead… Next door, a Charmander…" | Same street: the pump-house gauge drops to 0 → pan next door, a small orange lizard slips under a parked sedan's bumper, tail flame first | Slow pan from the gauge to the driveway, settling on the tail | pump whine dies, soft lizard yawn | PUMPS DIE · **CHARMANDER** |
| 8 | 28.3–33.1 | "Its tail burns at a thousand degrees…" | Under the car: the tail flame on the oil pan → the car bursts → fire runs up the dry hill behind the houses | Low under-car view → pull out wide to show the hill catching | flame hiss, **whoomph**, crackling bed | **1,000°** · HILL |
| 9 | 33.1–35.4 | "With dry hydrants…" | A firefighter cranks a hydrant: one weak drip. Radio up: "Need air drop." (text only) | Push on the drip | hydrant squeal, drip, radio static | DRY |
| 10 | 35.4–40.0 | "But the sky already belongs to Pidgeot…" | Cockpit view: a flock of huge crested birds, one fills the glass, the windshield spiderwebs → pull back to the airport board flipping to GROUNDED | One move: cockpit push → crash → snap back to the terminal wide | engines, **SHATTER**, alarm beep, split-flap clatter | **PIDGEOT** · GROUNDED |
| 11 | 40.0–44.3 | "Now only trucks can bring food…" | A line of food trucks on a highway → their brake lights → a colossal Snorlax asleep across every lane, belly rising | Drone glides forward along the trucks, rises over the belly | air brakes, horns, huge slow snore | **HALF-TON** |
| 12 | 44.3–46.3 | "By night, every grocery shelf is empty." | Supermarket by flashlight: bare shelves, one dented can rolling | Slow lateral dolly | can rolling, distant crowd | **EMPTY** |
| 13 | 46.3–51.7 | "So people do the only thing left…" | Inside a house on the **home street**: a dad bolts the door, a mom snaps off the last lamp, two kids under a blanket in the dark | Static, then a gentle push into the dark as the last light dies | bolt clack, switch click, whisper-quiet | LOCK · **DARK** |
| 14 | 51.7–55.7 | "That is the mistake…" | The dark hallway: a wide white grin and red eyes open in the shadow; breath turns to fog | Push into the grin, lands on "body heat" | sub drone, giggle, ice crackle | **MISTAKE** · BODY HEAT |
| 15 | 55.7–58.6 (+0.8 s black) | "On that quiet street…" | Outside the same house from shot 3: frost spreads across one bedroom window, a red glow behind it. The pole and the sleeping Pikachu sit in the corner (loop to frame 1) | Slow push to the window; hard cut to black on "frost" | frost creak, then silence | **FROST** |

### Sets: 6 (most of the episode stays on one street)
1. **Home street** (#1–9, #13–15): pole with a transformer, lawns, houses with switchable windows, a pump house, a driveway sedan, a dry hill behind, a hydrant, and one interior set (hallway and living room). *Reused in Part 2 #2 and Part 3 #14–16.*
2. **Aerial grid** (#6): the street from above plus a town and county light grid, with lights switched off in a radial wipe.
3. **Cockpit and terminal** (#10): cockpit glass with a crack texture, a bird flock, a split-flap board.
4. **Highway** (#11): truck line and a Snorlax across every lane.
5. **Supermarket** (#12): bare shelves, flashlight cone.
6. Black (#15 tail).

---

## PART 2: "HUMANITY'S FATAL MISTAKE"

### 0–5 s hook
| Time | Words | Picture |
|---|---|---|
| 0.0–5.1 s | "On day two of Pokémon existing in real life, humans stop running. And they make one fatal mistake." | **First frame:** a close-up of an engineer's face, lit yellow and grinning with greed, eyes wide. In front of him, a Pikachu in a steel cage with jumper clamps on its cheeks, sparks streaming down a cable. Banner `IF POKÉMON WERE REAL · PART 2`. On "fatal mistake", a padlock snaps shut in the foreground. |

### Narration (`script.txt`-ready): 202 words
```
On day two of Pokémon existing in real life, humans stop running. And they make one fatal mistake.

When the sun rises, the Gengar fade, and the frozen cities empty out. Grocery stores are stripped bare in an hour. The army rolls in, but bullets bounce off steel hides like hail.

Then, in one dark power station, an engineer notices something. A single captured Pikachu, chained to a cable, is lighting an entire block. For free.

By noon, the story is everywhere. And everything flips. Nobody hunts Pokémon anymore. They farm them.

Warehouses fill with cages. Thousands of Pikachu run on wheels to keep the cities glowing. Charmander are sold to armies as living flamethrowers.

Humans finally feel safe again. But one government wants more than safe. It wants a weapon that nothing on Earth can stop.

So it funds a secret lab under a mountain. Scientists splice the strongest Pokémon DNA into one body, and wire its brain to a kill switch.

On day sixty, the tank opens. The creature inside obeys every command.

On day sixty-one, the mountain is gone. Only a smoking crater is left.

And floating above it, calm and pale, something turns to look at the cages.
```

**Cause chain:** the Gengar night ends → the cities flee and starve → the guns fail → helpless, one engineer sees a caged Pikachu light a block → the hunt turns into farming → cages and fire-weapons make humans feel safe → feeling safe breeds greed for a perfect weapon → the lab builds a "controlled" creature → it obeys on day 60 → day 61, crater → the thing above it looks at the cages (Part 3's hook).

### Cue sheet: 15 shots
| # | Time | Line | On screen | Camera | SFX | Caption punch |
|---|---|---|---|---|---|---|
| 1 | 0.0–5.1 | "On day two… fatal mistake." | Engineer's greedy, yellow-lit face; caged Pikachu with clamps on its cheeks; padlock snaps shut on "mistake" | Push from the face down to the padlock | electric hum, crackle, **CLACK** | **DAY 2** · FATAL |
| 2 | 5.1–8.9 | "When the sun rises…" | **Home street** (Part 1) at sunrise: frost melts off the window, the grin shrinks into the last shadow; cars packed with families pull away | Slow crane up from the window to the road | thaw drip, engines, car doors | DAY 2 · EMPTY |
| 3 | 8.9–11.1 | "Grocery stores are stripped bare…" | Crowd pours through a smashed supermarket door, carts colliding | Locked wide, gentle push | glass, shouting, cart crash | **STRIPPED** |
| 4 | 11.1–14.6 | "The army rolls in…" | Soldiers fire at a steel-plated Aggron on a bridge; bullets spark off its armour | Low angle behind the soldiers, push to Aggron's face on "hail" | rifle bursts, ricochet *pings*, roar | **BULLETS** · BOUNCE |
| 5 | 14.6–17.4 | "Then, in one dark power station…" | Dead control room by flashlight; one panel needle twitching up | Slow push on the needle | flashlight click, one rising beep | **NOTICES** |
| 6 | 17.4–21.7 | "A single captured Pikachu…" | A Pikachu chained in a crate, cable from its cheeks → pull out through a window: one lit block in a black city | One long pull-out, settling on the lit block on "free" | crackle, then a choir-like hum, chime on "free" | **FOR FREE** |
| 7 | 21.7–26.3 | "By noon, the story is everywhere…" | Wall of phones and TVs: FREE POWER headline → hunters lowering rifles and picking up nets and cages | Slow lateral dolly along the screens to the hunters | news stings, chatter, net *whoosh* | **FARM** THEM |
| 8 | 26.3–30.6 | "Warehouses fill with cages…" | Huge warehouse: endless rows of cages with wheels, a Pikachu running on each, cables to a city skyline glowing through the doors | Push down the aisle toward the glowing doors | wheel squeak loop, buzz, sad squeaks | **CAGES** |
| 9 | 30.6–32.9 | "Charmander are sold to armies…" | Auction pen: a soldier pays cash, a muzzled Charmander on a chain, tail flame twitching | Static medium, push on the muzzle | auction gavel, chain clink | **FLAMETHROWERS** |
| 10 | 32.9–36.3 | "Humans finally feel safe… more than safe." | City lit again at night, people laughing at a café → cut to a dark war room, generals around a map | Gentle push in each half; cut on "But" | café chatter → low drone | **SAFE** |
| 11 | 36.3–41.7 | "It wants a weapon… under a mountain." | Night mountain; a blast door grinds open in the rock, trucks rolling in | Slow crane down the mountain face to the door | wind, door grind, boom | **SECRET LAB** |
| 12 | 41.7–46.6 | "Scientists splice…" | Lab: DNA strands from several silhouettes merging on a screen → a fluid tank with a pale shape; a red KILL SWITCH under glass | Track from the screen to the tank, land on the switch | lab beeps, bubbling, switch-cover click | **KILL SWITCH** |
| 13 | 46.6–50.0 | "On day sixty, the tank opens…" | Tank drains; a tall pale figure kneels; scientists cheer behind glass | Low push on the kneeling figure | drain hiss, applause muffled | **DAY 60** · OBEYS |
| 14 | 50.0–53.7 | "On day sixty-one…" | Aerial: where the mountain stood, a smoking crater | Slow rise | distant thunder, rumble tail | **DAY 61** · GONE |
| 15 | 53.7–57.7 (+0.8 s black) | "And floating above it…" | Over the crater, a pale floating figure (Mewtwo), back to camera; it turns its head toward the warehouse glow on the horizon (loop to frame 1's cage) | Push toward its eyes; cut to black on "cages" | low psychic hum, silence | **CAGES** |

### Sets: 10
1. **Power station** (#1, #5, #6): control room and caged-Pikachu crate. *Reused in Part 3 #5.*
2. **Home street** at sunrise (#2): from Part 1.
3. **Supermarket front** (#3).
4. **Bridge** (#4): soldiers and Aggron.
5. **Screens wall** (#7).
6. **Warehouse of cages** (#8). *Reused in Part 3 #5–6.*
7. **Auction pen** (#9).
8. **City café and war room** (#10).
9. **Mountain and lab** (#11–13): blast door, DNA screen, tank, kill switch.
10. **Crater** (#14–15). *Reused in Part 3 #2.*

---

## PART 3 (FINALE): "EARTH CHANGED HANDS"

### 0–5 s hook
| Time | Words | Picture |
|---|---|---|
| 0.0–4.9 s | "When humans build the strongest Pokémon in real life, it takes two seconds to end human rule." | **First frame:** a big close-up of a fighter pilot's eyes through the visor, wide with terror, a red LOCK warning on the HUD. Through the canopy, Mewtwo floats calmly with one finger raised. Banner `IF POKÉMON WERE REAL · FINALE`. On "two seconds", a 2 s countdown on the HUD. |

### Narration (`script.txt`-ready): 204 words
```
When humans build the strongest Pokémon in real life, it takes two seconds to end human rule.

Above the crater, Mewtwo floats in silence. Four fighter jets scream toward it, missiles locked.

It lifts one finger. Every engine dies at once. The jets glide down like paper, the pilots landing softly in a field. It does not even need to kill to win.

Then it turns toward the cities. One by one, every warehouse lock melts. The cages fold open. Millions of Pokémon walk out.

People brace for the end. It never comes.

Because the attacks stop. Freed, they go back to forests, rivers and skies. They were never fighting humans. They were fighting cages and hunger.

Mewtwo vanishes, and humanity is left with one choice. Share the planet.

Year one looks nothing like the games. No Pokéballs. No trainers. Deserts become solar fields where electric colonies feed. Rangers patrol firebreaks beside sleeping Charmander. Airliners fly corridors the Pidgeot leave open.

On that same quiet street, a girl leaves a dead lantern on her porch. At dusk, a wild Pikachu charges it, then walks back into the woods.

If Pokémon woke up tomorrow, the world would not end. Humans would just stop owning it.
```

**Cause chain:** the made weapon is attacked → it disarms without killing (it can't be controlled, and it doesn't need to kill) → it frees the cages → humans expect revenge, but freed and fed, the creatures stop attacking → that shows what the attacks really were → Mewtwo leaves humanity one choice → Year 1 is built around sharing → the Part 1 street, the Part 1 pole, the same kind of Pikachu, now giving light instead of stealing it.

### Cue sheet: 16 shots
| # | Time | Line | On screen | Camera | SFX | Caption punch |
|---|---|---|---|---|---|---|
| 1 | 0.0–4.9 | "When humans build…" | Pilot's terrified eyes, red LOCK on the HUD, Mewtwo through the canopy with one finger up; HUD timer 2…1 | Slow push into the visor | cockpit alarm, breathing, missile tone | **TWO SECONDS** |
| 2 | 4.9–9.1 | "Above the crater…" | **Crater** set (Part 2): Mewtwo floating, cloak of smoke; four jets in formation scream in from the horizon | Wide low angle, gentle push as the jets close | silence → jet scream rising | **MISSILES LOCKED** |
| 3 | 9.1–11.7 | "It lifts one finger…" | Mewtwo's hand: one finger lifts with a faint purple glow → all four afterburners go out at once | Close on the finger, rack focus to the jets | soft *thrum*, four engines whine down | **ONE FINGER** |
| 4 | 11.7–18.0 | "The jets glide down like paper…" | Jets drifting down slowly in a purple glow; canopies open, pilots float down and sit in tall grass, staring | Slow tilt down with the falling jets to a pilot's stunned face | wind, gentle thud in grass | **SOFTLY** · KILL |
| 5 | 18.0–21.7 | "Then it turns toward the cities…" | Warehouse of cages (Part 2): padlocks glow orange and drip like wax, one after another down the aisle | Push down the aisle following the melting locks | sizzle chain, metal drip | **LOCKS MELT** |
| 6 | 21.7–24.3 | "The cages fold open…" | Doors fold open; Pikachu, Charmander and others step out blinking into daylight through the open doors | Static wide, a gentle rise | doors creak, many paws, rising music | **OPEN** |
| 7 | 24.3–26.6 | "People brace for the end…" | Families on a city street hold each other, eyes shut… then open them: nothing | Gentle push on a mother's face as her eyes open | held breath, silence | **NEVER COMES** |
| 8 | 26.6–30.3 | "Because the attacks stop…" | One sweeping landscape: Pikachu into a forest, Gyarados into a river, Pidgeot rising into clouds | Big slow crane up from the forest edge to the sky | wind, birdsong, music swells | **FREED** |
| 9 | 30.3–33.4 | "They were never fighting humans…" | The caged Pikachu from Part 2 #6, chain scar on its leg, eating berries in a clearing and curling up to sleep | Slow push on its face | quiet forest, small content chirp | **CAGES · HUNGER** |
| 10 | 33.4–36.9 | "Mewtwo vanishes…" | Mewtwo over the crater fades into the sunrise light; only a ripple remains | Static, then a slow push to the empty sky | psychic hum fades | **SHARE** THE PLANET |
| 11 | 36.9–40.0 | "Year one looks nothing like the games…" | Title card `YEAR 1`; a cracked red-and-white ball half buried in grass, weeds through it | Slow push | wind, one music note | **NO TRAINERS** |
| 12 | 40.0–42.3 | "Deserts become solar fields…" | Desert solar field; electric Pokémon colonies basking on the panels, power lines running off to a city | Slow lateral dolly | warm buzz, gentle chirps | **SOLAR** |
| 13 | 42.3–46.0 | "Rangers patrol firebreaks… Airliners fly corridors…" | A ranger walks a firebreak past a sleeping Charmander → crane up: an airliner passes in a lit corridor between Pidgeot flocks | One crane up from the ground to the sky | footsteps, crackle, distant jet and wingbeats | **CORRIDORS** |
| 14 | 46.0–50.0 | "On that same quiet street…" | **Home street** (Part 1), same pole, now at golden dusk: a girl (one of the Part 1 kids) sets a dead camping lantern on the porch rail | Same framing as Part 1 #3, gentle push | crickets, screen door | **SAME STREET** |
| 15 | 50.0–53.7 | "At dusk, a wild Pikachu charges it…" | A Pikachu hops onto the rail, touches the lantern, which glows warm; it hops down and walks toward the trees | Gentle push, then a slight pan as it walks away | soft *zap*, lantern hum, small chirp | **CHARGES** |
| 16 | 53.7–58.3 (+1.0 s hold) | "If Pokémon woke up tomorrow…" | Wide: the street at night, every porch with a glowing lantern, the pole from Part 1 #1 in the foreground with no Pikachu biting it; the girl waves at the woods | Slow pull-out to the full street (mirrors Part 1 #6's blackout aerial, now lit) | music resolves, crickets | **STOP OWNING IT** |

### Sets: 9
1. **Cockpit** (#1): canopy, HUD with LOCK and timer.
2. **Crater sky** (#2–4, #10): from Part 2, plus four jets and a grass field.
3. **Warehouse of cages** (#5–6): from Part 2.
4. **City street** (#7).
5. **Wild landscape** (#8–9): forest, river, sky, clearing.
6. **Year 1 grass** (#11): broken ball prop.
7. **Solar desert** (#12).
8. **Firebreak and sky corridor** (#13).
9. **Home street at dusk and night** (#14–16): from Part 1, with warm lights.

---

## Posting text (short, hook only, never a retelling)
| Part | Caption | Pinned comment (< 60 chars) |
|---|---|---|
| 1 | What if Pokémon woke up tomorrow? ⚡ | Which Pokémon would break the world first? |
| 2 | Day two. Humans got greedy. | One Pikachu = free power. Would you cage it? |
| 3 | Finale. Who really owns Earth? | Part 1's street, Year 1. Did it end right? |

The posting text is outside the narration, so the second-person rule doesn't apply to it.

## Production notes
- **Loop:** each final frame leads back into its first frame: Part 1 frost → the street and pole, Part 2 cages → the caged Pikachu, Part 3 lit pole → Part 1's pole.
- **Turns every 8–10 s:** blackout (~17 s), fire (~28 s), Pidgeot (~35 s), Snorlax (~40 s), "the mistake" (~52 s) in Part 1. Same density in Parts 2 and 3.
- **Camera:** gentle pushes, cranes and pulls only (owner taste), with each move landing on the caption punch word. No whip pans, no cut under 1.8 s.
- **Faces:** every hook opens on a big close-up of a human face with a strong emotion (thrill, greed, terror) together with the creature, per the VIRAL_PLAN anatomy.
