// Hauk's own videos (YouTube channel "The VI Field Guide", Dec 30). One entry per video, in playing order.
//   id = YouTube id, t = short title, len, poster = one of our own captures, date = upload date
//   mission = mission slug (embed on that page + "Video" on the 100% route), chal = "<category>:<challenge>" (challenges page
//   + route), race = race challenge id (races guide), county = area page the video belongs to
//   job = route row key (`k`) of a side job (stat boosts or its own guide), event = random event id (random events guide)
//   parts = [seconds, label, then the item keys ("<type>:<id>") when the part shows our collectibles]
// Collectible rows get a "Video" link that starts at the right second (db.js -> i.video -> partials/shots.njk).
const S = "/assets/img/shots/";
const C = "collectible-cards:", H = "basketball-hoops:", F = "cocaine-flamingos:", W = "waink-locations:", M = "magazines-books-comics:", D = "discovered-styles:";
const s = (x) => x.split(":").reduce((a, b) => a * 60 + +b, 0);
const p = (...rows) => rows.map(([at, label, ...keys]) => ({ at, sec: s(at), label, keys }));
const date = "2026-12-30";

const items = [
  { id: "FRG_ujiV21o", mission: "prologue", t: "Prologue", len: "11:02", poster: "mission/prologue-cell.webp",
    parts: p(["0:00", "Opening"], ["1:15", "Lucia's cell"], ["2:10", "Through the prison"], ["4:17", "Meeting Stefanie"], ["5:46", "Payday Advance"], ["6:48", "Escape the police"], ["7:52", "Back with Stefanie"], ["8:26", "Return to the coffee shop"], ["9:15", "Ending"]) },
  { id: "C0Sj9m0hZr8", mission: "gone-fishing", t: "Gone Fishing", len: "27:22", poster: "mission/gone-fishing-dock.webp",
    parts: p(["0:00", "Chapter 1 begins"], ["0:34", "Jason and Cal"], ["2:54", "Follow the plane"], ["5:38", "Watch the camp"], ["7:28", "Go ashore (Girardi ES9)"], ["8:18", "First guard (Wortham W-14)"], ["9:44", "Free Donnie (Knife)"], ["10:58", "Shed with the Moreland 850"], ["11:34", "Cash in the trailer"], ["12:34", "Escape in the sea plane"], ["14:04", "Land at Brian's marina"], ["18:24", "Drive Cal home"], ["20:34", "Drive to Jason's house"], ["22:24", "Phone call"], ["24:44", "Next morning"]) },
  { id: "mQjK-CSbt1U", county: "mariana-county", t: "All collectibles in Jason's house", len: "5:30", poster: "col/magazines-books-comics/ashes-of-glory-place.webp",
    parts: p(["0:00", "Donnie's text and the cash in the mailbox"], ["0:33", "Outside the house"], ["1:25", "Ashes of Glory", M + "ashes-of-glory"], ["1:58", "Lethal By Design", M + "lethal-by-design"], ["2:19", "Orca: A Whole Different Animal", M + "orca"], ["2:43", "Feed Dolores the snake"], ["3:01", "Body Copy", M + "body-copy"], ["3:31", "Off the Hook", M + "off-the-hook"], ["4:41", "Hammer"], ["5:07", "Basketball hoop", H + "kl-jason"]) },
  { id: "P4zEpcLSLak", chal: "sports:basketball-streak", t: "Basketball Streak: the easiest way", len: "1:26", poster: "col/basketball-hoops/kl-jason-place.webp", parts: [] },
  { id: "HjG37dNM8nk", county: "mariana-county", t: "Key Lento, part 1: around Jason's house", len: "4:48", poster: "col/basketball-hoops/kl-bend-place.webp",
    parts: p(["0:00", "Santiago Lopez", C + "panic-lopez"], ["1:06", "Passion B.C.", M + "passion-bc-kl"], ["2:47", "Peach Palm hoop", H + "kl-bend"], ["3:38", "The Educated Woman (White)", C + "educated-woman"], ["4:32", "Two bags to sell"]) },
  { id: "TpJ86FJ6O7Q", mission: "gear-up", t: "Gear Up", len: "3:19", poster: "mission/gear-up-shop.webp",
    parts: p(["0:00", "Where to start"], ["0:17", "Talk to Andrew"], ["1:09", "Pick a discounted longarm"], ["1:27", "Modify the rifle"], ["2:20", "Fight in the parking lot"]) },
  { id: "s9kuIsBqH2Q", county: "mariana-county", t: "Key Lento, part 2: east side", len: "9:58", poster: "col/basketball-hoops/kl-waterfront-court-place.webp",
    parts: p(["0:00", "Dolphin Dr hoop, by the Book Swap", H + "kl-dolphin-book-swap"], ["0:42", "Killer Prom (Book Swap)", M + "swap-2"], ["1:24", "Dolphin Dr garage hoop", H + "kl-dolphin"], ["2:12", "DriveShaft Hustler (Standout)"], ["2:45", "Marquise Bernard", C + "panic-3"], ["3:39", "Flamingo, Surfside Dr", F + "kl-house-corner"], ["5:06", "Turbo Ruiner (Standout)"], ["5:39", "Beach court hoop", H + "kl-waterfront-court"], ["6:42", "Carl Kasey", C + "narcos-kasey"], ["7:12", "Georgie Macklerath (Silver)", C + "manatees-macklerath-silver"], ["8:12", "Losing the cops"], ["8:51", "Safe in the canoe and kayak shop"]) },
  { id: "tRLKP3jM21M", mission: "just-a-scratch", t: "Just a Scratch", len: "2:31", poster: "mission/just-a-scratch-shop.webp",
    parts: p(["0:00", "Where to start"], ["0:14", "Talk to Joey"], ["1:17", "Restore the engine"], ["1:34", "Respray the Ganado"], ["2:03", "Finish"]) },
  { id: "6q4yrA_Fbu8", county: "mariana-county", t: "Key Lento, part 3: west side", len: "8:17", poster: "col/waink-locations/sculpture-whale-place.webp",
    parts: p(["0:00", "Surfside Dr court hoop", H + "kl-surfside-court"], ["0:54", "Remy Herbert (Orange)", C + "penetrators-herbert-orange"], ["1:24", "Flamingo, decorated house", F + "kl-decorated-house"], ["2:36", "Flower Child Woodland (Standout)"], ["3:33", "Dicked Down in Deep Space", M + "dicked-down-kl"], ["4:12", "Flamingo, Sunset Dr shore", F + "kl-rocks"], ["5:42", "Plunge Masters Deep Sea Chalet", W + "curiosity-plunge"], ["6:42", "The Wonder Whale", W + "sculpture-whale"], ["7:39", "Wokester (Blue)", C + "ratface-27"]) },
  { id: "oC3cstl7JuU", mission: "lab-fees", t: "Lab Fees", len: "5:06", poster: "mission/lab-fees-shop.webp",
    parts: p(["0:00", "Where to start"], ["0:18", "Call Brian"], ["0:53", "Talk to the clerk"], ["1:25", "Get the rent"], ["2:13", "The door code"], ["2:33", "The back room"], ["3:35", "Call Brian again"], ["4:13", "Drop-off at Brian's lockup"]) },
  { id: "a0NuyKXgWSM", county: "mariana-county", t: "Key Lento, part 4: far west", len: "3:36", poster: "col/waink-locations/sculpture-plaque-place.webp",
    parts: p(["0:00", "Hoop behind The Red Lotus", H + "kl-red-lotus"], ["1:42", "Parachute on the radio tower"], ["2:44", "Fatal Incursion Plaque", W + "sculpture-plaque"]) },
  { id: "4r6GyMQpiOQ", county: "mariana-county", t: "Key Lento, part 5: the 247 and the north", len: "3:18", poster: "col/collectible-cards/ed-rightwing-bronze-place.webp",
    parts: p(["0:00", "Right Wing (Bronze)", C + "ed-rightwing-bronze"], ["1:16", "RX Men and Off the Hook", M + "rx-men", M + "off-the-hook-247"], ["2:06", "North hoop", H + "kl-north"]) },
  { id: "r5ytbx3N8lg", chal: "criminal:mugging", t: "Mugging: rob 5 pedestrians fast", len: "0:59", poster: "col/basketball-hoops/kl-surfside-court-place.webp", parts: [] },
  { id: "Ov7NDWYNSMc", county: "mariana-county", t: "Corsair Key: flamingo and Triangler Sculpture", len: "2:28", poster: "col/waink-locations/sculpture-7-place.webp",
    parts: p(["0:00", "Corsair Key swamp flamingo", F + "corsair-swamp"], ["1:17", "Drive to the car park"], ["1:40", "Triangler Sculpture", W + "sculpture-7"]) },
  { id: "i8qghKnZvbk", mission: "unwanted-attention", t: "Unwanted Attention", len: "10:42", poster: "mission/unwanted-attention-gate.webp",
    parts: p(["0:00", "Where to start"], ["0:36", "Drive to Hamlet with Cal"], ["3:42", "Search the impound yard"], ["4:30", "Spot the Phoenix"], ["5:15", "Lower the car from the tow truck"], ["5:40", "Lose the cops"], ["7:20", "Respray at Pay 'n' Spray"], ["8:06", "Drive to Brian's garage"], ["9:18", "Take off your hat and glasses"], ["9:36", "Buy a new outfit at Big Shots"]) },
  { id: "XMMBZB85EE8", county: "vice-dale-county", t: "Hamlet, part 1: Big Shots, Pollo Diablo and the 247", len: "5:22", poster: "col/collectible-cards/ed-13-place.webp",
    parts: p(["0:00", "Vaccerine (Blue)", C + "ed-13"], ["1:37", "Duke King (Blue)", C + "swingers-duke-king"], ["3:31", "Bombazo and Special Friends Force", M + "bombazo-hamlet", M + "special-friends-hamlet"], ["4:20", "Christian Yee (Red)", C + "wrath-christian-yee"]) },
  { id: "waa_eCg_XGs", county: "vice-dale-county", t: "Hamlet, part 2: two cards and a flamingo", len: "3:59", poster: "col/cocaine-flamingos/hamlet-bmx-yard-place.webp",
    parts: p(["0:00", "Jesus De Fuente", C + "corkers-6"], ["1:19", "Alexander Avain (Blue)", C + "penetrators-8"], ["2:37", "Flamingo by the BMX Stunt Run", F + "hamlet-bmx-yard"]) },
  { id: "62sXC0eO5ZE", race: "hamlet-bmx-stunt-run", t: "Hamlet BMX Stunt Run: gold medal", len: "1:45", poster: "mission/hamlet-bmx-start.webp", parts: [] },
  { id: "7WP21XU_VFk", county: "vice-dale-county", t: "Hamlet, part 3: the apartment blocks", len: "3:26", poster: "col/magazines-books-comics/law-litigation-place.webp",
    parts: p(["0:00", "Illuminaughty (Blue)", C + "ratface-12"], ["0:59", "Law and Litigation in Leonida", M + "law-litigation"], ["1:48", "Nicole", C + "delights-2"], ["2:25", "Flamingo, L-shaped house", F + "hamlet-l-house"]) },
  { id: "o7XAuov6yas", county: "vice-dale-county", t: "Hamlet, part 4: downtown rooftops", len: "6:06", poster: "col/basketball-hoops/hamlet-courtyard-place.webp",
    parts: p(["0:00", "Beck R. Heffer (Silver)", C + "narcos-10"], ["1:27", "Ratface (Silver)", C + "ed-32"], ["2:38", "Gothic Garnet", D + "gothic-garnet"], ["4:18", "Hamlet courtyard hoop", H + "hamlet-courtyard"], ["5:20", "Flamingo, green house", F + "hamlet-green-house"]) },
  { id: "yJlyhj21fpE", county: "vice-dale-county", t: "Hamlet, part 5: Globe Oil, the wrestling ring and the west", len: "7:44", poster: "col/collectible-cards/wrestling-1-place.webp",
    parts: p(["0:00", "No Flushers poster, Globe Oil"], ["0:58", "Funny Bones (Pink)", C + "ed-26"], ["1:56", "The No Flushers text"], ["2:49", "Pêche Magazine", M + "peche-hamlet"], ["3:15", "Chico Bonez", C + "wrestling-1"], ["4:11", "Backyard Wrestler Belt & Luchadora", D + "backyard-wrestling-belt"], ["4:47", "Ear Web Buzz Cut", D + "lucia-buzz-cut"], ["5:30", "Xavier Gomez", C + "corkers-5"], ["6:37", "President Quinn (Red)", C + "rightwing-19"]) },
  { id: "kvpoGMV1ArM", county: "mariana-county", chal: "survival:zoologist", t: "Marshland Animal Park, two cards on the way and Boris", len: "7:22", poster: "col/waink-locations/landmark-15-place.webp",
    parts: p(["0:00", "J.D. Wild", C + "wrestling-11-alt"], ["0:31", "Marshland Animal Park: every animal (Zoologist)"], ["4:16", "Ratface (Blue)", C + "ratface-3"], ["5:03", "Pelican Valley Observation Tower", W + "landmark-15"], ["5:41", "Boris (Gold)", C + "hooker-9"]) },
  { id: "LorVISyvF-0", event: "hunters", t: "Random event: the hunting accident", len: "4:22", poster: "mission/random-hunters-pickup.webp",
    parts: p(["0:00", "Shouting by Cicada Ave"], ["0:56", "Fetch the hunters' pickup"], ["1:58", "Drive to the hospital"], ["4:02", "The reward"]) },
  { id: "ATdt-FEHAdQ", mission: "pipework", t: "Pipework", len: "4:45", poster: "mission/pipework-house.webp",
    parts: p(["0:00", "Mandy's house"], ["1:44", "The plunger in the bathroom"], ["2:04", "The kitchen sink"], ["2:29", "The pipe under the sink"], ["4:06", "Leaving"]) },
  { id: "kS0V_3hW9pI", job: "shirley-rum", t: "Get Shirley's Rum", len: "3:12", poster: "mission/shirleys-rum-house.webp",
    parts: p(["0:00", "Talk to Shirley"], ["1:15", "Three Sheets Liquor"], ["2:24", "Back to Shirley"]) },
  { id: "8UTG97zYo2g", county: "mariana-county", t: "Key Lento, part 6: Georgia and The Rusty Anchor", len: "4:47", poster: "mission/rusty-anchor-pool.webp",
    parts: p(["0:00", "Georgia (Purple)", C + "nine-georgia"], ["0:39", "Aimie (Pink)", C + "nine-aimie"], ["1:41", "Bang For Your Buck"], ["2:13", "Pool opponent"], ["3:24", "Lupin Juarez", C + "futbol-juarez"], ["4:06", "Square Goatee", D + "square-goatee"], ["4:26", "Flamingo by the hydrant", F + "kl-hydrant"]) },
  { id: "swvbMO-c07Y", mission: "hey-arnold", t: "Hey Arnold!", len: "12:41", poster: "mission/hey-arnold-hotel.webp",
    parts: p(["0:00", "Where to start"], ["2:22", "One Stop Liquor"], ["3:44", "The search area"], ["4:03", "Meeting Arnold"], ["5:33", "The chase"], ["6:28", "Two stunt jumps"], ["8:23", "On foot to the pier"], ["9:58", "At the pool"], ["12:29", "Next morning"]) },
].map((v) => ({ ...v, date, poster: S + v.poster }));

export default items;
