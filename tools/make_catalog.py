"""Writes addon/web/catalog.json, the single source of game data for both the Python engine and the JS renderer."""
import json, os

LOCS = [
    ("pond", "Duckweed Pond", 0, "Still water. Forgiving fish."),
    ("river", "Night Shift River", 1200, "Runs all night. So do the regulars."),
    ("reef", "Lamplight Reef", 7500, "Loud colors, quiet water."),
    ("sea", "Open Water", 30000, "Nothing to hold on to but the rod."),
    ("trench", "Midnight Trench", 90000, "The fish bring their own lamps."),
    ("sky", "Sky Lake", 240000, "Nobody is sure what is holding it up."),
]
# id, name, rarity, (min,max cm), body, palette[back, base, belly, fin, accent], pattern, extras, clue, note
S = {
"pond": [
 ("bluegill","Bluegill",0,(10,28),"oval",["#2f5d8a","#4f9bb5","#ffb35c","#2f5d8a","#1d2f57"],"bands",["gilldot"],"Round, common, and has a dark spot where an ear would be.","Will bite anything, including good advice."),
 ("goldfish","Goldfish",0,(6,22),"oval",["#f0692e","#ff9a3d","#ffe0a3","#ff7a3d","#ffffff"],"none",["fantail"],"Famous for its memory, unfairly.","Remembers for months, actually. Rude rumor."),
 ("minnow","Minnow",0,(4,11),"slim",["#5d8a6b","#a9cfa4","#f1f7dc","#7fae86","#36584a"],"line",[],"Very small. Travels with everyone it knows.","One card is not much. Neither is one minnow."),
 ("tadpole","Tadpole",1,(2,6),"tadpole",["#4b4a3a","#6f7050","#b6b887","#8c8d63","#2b2a22"],"none",["smile"],"Not finished yet.","Still learning. No shame in it."),
 ("perch","Yellow Perch",1,(15,38),"bass",["#6d7a26","#d9c13a","#fff1b8","#f0762e","#44511c"],"bands",["spiny"],"Yellow, with stripes it did not ask for.","Sits up straight when you look at it."),
 ("catfish","Channel Catfish",2,(35,110),"bass",["#4a5568","#7b8aa0","#dfe5ea","#55627a","#2c3445"],"spots",["whiskers"],"Tastes with its whole body.","Purring not confirmed."),
 ("koi","Koi",3,(30,85),"bass",["#f7f3ea","#fffaf0","#ffffff","#ffe9d6","#ee4b2b"],"patches",["whiskers"],"Somebody loved this one and named it.","Older than your deck. Possibly wiser."),
 ("leech","The Old Leech",4,(90,160),"eel",["#3b2a45","#6a4a6f","#c08a9b","#8a5a7d","#241a2e"],"bands",["teeth","crown"],"You have failed this one before. Many times.","Lapses: 47. Landed anyway."),
 ("pumpkinseed","Pumpkinseed",0,(9,25),"sunny",["#2f6f73","#e0a03a","#ff8f3f","#3f7f86","#3fb7c4"],"none",["earspot"],"Named after something you scoop out in October.","Not a snack. Has been asked."),
 ("stickleback","Stickleback",0,(3,8),"slim",["#4f6a52","#9fb58a","#e8ecd0","#7d9a78","#2f463a"],"bands",["spines3"],"Three spikes on its back. The father minds the nest.","Builds a whole house, then waits for a compliment."),
 ("paintedturtle","Painted Turtle",1,(9,25),"turtle",["#2f4a40","#6d8a48","#f0c65a","#587640","#ef6a3a"],"none",[],"Sunbathes on a log with nine friends, stacked.","Takes its dorm room everywhere."),
 ("largemouth","Largemouth Bass",1,(25,75),"bass",["#4a6a35","#8aa552","#f3f0cf","#6f8a45","#2c4226"],"none",["gape","zigline"],"Could swallow its own head, if that were useful.","Every photo of it is also a photo of somebody's uncle."),
 ("gar","Spotted Gar",2,(50,110),"needle",["#5a5a35","#9a9458","#efe8c4","#8a7d45","#3a3822"],"spots",["beak"],"Looks like a floating stick, until the stick opens.","Breathes air when the water gets boring."),
 ("snapper","Snapping Turtle",2,(20,47),"turtle",["#3c3a2a","#77704a","#cfc08a","#5f5a3c","#a89a5a"],"none",["snap"],"Do not offer it a finger.","Slow to anger. Quick after that."),
 ("mirrorcarp","Mirror Carp",3,(40,110),"carp",["#6a4a2a","#b5803f","#f0d9a0","#8a5a34","#ffd98a"],"none",["mirrors","whiskers"],"Lost most of its scales. The ones it kept are huge.","Checks its hair in itself."),
 ("mossback","Old Mossback",4,(180,320),"turtle",["#4a4030","#7f7a52","#d9c993","#6a6544","#9fb55a"],"none",["pond"],"There is a pond in the pond, and it is walking.","Sat down for a minute in 1911."),
 ("procrastinator","The Procrastinator",4,(150,280),"frogface",["#5a6a3a","#8fa552","#e9e3b0","#74874a","#d8a93f"],"spots",["asleep"],"Will get to the answer. In a minute.","Was going to escape, but then it got late."),
 ("doodle","The Margin Doodle",4,(150,297),"doodle",["#9fc4e0","#fbf8ee","#ffffff","#d3e2f5","#2f55c8"],"none",[],"Swam out of somebody's notes during a slow lecture.","The notes were on mitosis. The fish was better."),
],
"river": [
 ("trout","Rainbow Trout",0,(20,60),"torpedo",["#56724f","#a8bf9a","#f4efe0","#8fa77f","#ea6f7c"],"trout",[],"Freckled, with a pink stripe down the middle.","Overdressed for a Tuesday."),
 ("dace","Dace",0,(8,22),"slim",["#54707f","#a7c3c9","#f3f7f2","#e58b56","#33505e"],"scales",[],"Silver. Leaves before you say hello.","In a hurry since spring."),
 ("grayling","Grayling",0,(20,50),"torpedo",["#5a5f8c","#9aa4c9","#e7e8f2","#b86fa5","#3e4270"],"spots",["sail"],"Wears a sail it does not need.","Dramatic entrance, polite exit."),
 ("crayfish","Crayfish",1,(5,16),"crab",["#a63a2a","#d9573a","#f29a6b","#c24a32","#5c1d18"],"none",[],"Walks backwards when nervous.","Has two hands and will use both."),
 ("salmon","Sockeye Salmon",1,(45,84),"torpedo",["#7d1f2e","#d8433f","#f28a72","#a32b35","#3f6b4c"],"none",["greenhead","hookjaw"],"Going home, uphill, on purpose.","Never once took the easy button."),
 ("pike","Northern Pike",2,(50,130),"long",["#3f5a2e","#7a9447","#efe9c1","#c9763a","#d9dd92"],"spots",["teeth","longsnout"],"All patience, then all teeth.","Has been looking at your lure since Monday."),
 ("sturgeon","Sturgeon",3,(120,340),"long",["#4d5058","#858a90","#d8d4c8","#696d75","#2f3238"],"scutes",["whiskers","longsnout"],"Predates teeth, and most opinions.","Two hundred million years of steady review."),
 ("overdue","The Overdue",4,(260,420),"long",["#24334d","#3f5f86","#a9d0db","#ff8a3d","#ffcf5a"],"scutes",["whiskers","crown","moss"],"Due yesterday. And the day before that.","It waited. You came back. That is the whole trick."),
 ("chub","Chub",0,(20,60),"chubby",["#6a6f52","#b5ab7a","#f3ecd2","#c98a4a","#8a7d52"],"none",["lips","netted"],"Round in the middle, and named for it.","Eats cheese. Nobody taught it that."),
 ("sculpin","Sculpin",0,(5,15),"sculpin",["#4a3f30","#8a744f","#d9c79a","#a98a55","#33291f"],"none",["fans","saddles"],"Sits on the bottom and does an impression of a rock.","Nine tenths head. One tenth plan."),
 ("rivershrimp","River Shrimp",1,(4,14),"shrimp",["#3f7a74","#8fcfc0","#dff5e6","#5aa79a","#e8604a"],"none",[],"See-through, mostly feelers, leaves tail first.","Ten legs, no agenda."),
 ("browntrout","Brown Trout",1,(25,90),"torpedo",["#6a4a24","#c08f3f","#f6dfa0","#9a6a34","#d8402f"],"none",["halos"],"Every red spot on its side wears a halo.","Comes home at dawn. Will not say from where."),
 ("paddlefish","Paddlefish",2,(80,220),"paddle",["#4f6470","#8aa0a8","#e3e6de","#647a86","#2f414c"],"none",["paddle"],"Swims with its mouth open and an oar on its face.","Always up a creek. Never without one."),
 ("electriceel","Electric Eel",2,(90,250),"bolt",["#3a3f35","#5d6650","#e8943f","#4a5244","#ffe14a"],"none",["skirt","volts"],"Six hundred volts, and half of its name is wrong.","Charges by the hour."),
 ("riverdolphin","Pink River Dolphin",3,(150,255),"dolphin",["#d97a94","#f4a9b8","#ffdbe0","#e08aa0","#c86580"],"none",["river"],"Blushing, long in the nose, and finds you by clicking.","Legend says it turns up at parties in a hat."),
 ("allnighter","The All-Nighter",4,(240,400),"wels",["#1f2440","#3a4270","#8f8ab5","#2d3460","#ffd76a"],"none",["windows"],"It is four in the morning and this is still up.","Runs on cold coffee and regret. Mostly the coffee."),
 ("deadline","The Deadline",4,(250,420),"pikey",["#5a2a2a","#a8483a","#f3d9a8","#7f3230","#ffcf5a"],"none",["clock"],"You can hear it ticking. It was moved up.","It has gone whooshing past before. Not today."),
 ("syllabus","The Syllabus",4,(500,900),"serpent",["#3a5fa8","#f3ead2","#ffffff","#e8a23a","#d8483f"],"none",[],"The whole course in one very long piece.","The answer was in here the entire time."),
],
"reef": [
 ("clownfish","Clownfish",0,(6,15),"oval",["#e65321","#ff7a2f","#ffb066","#ff7a2f","#ffffff"],"whitebands",[],"Lives somewhere that stings.","Not actually funny. Try asking."),
 ("damsel","Blue Damsel",0,(4,9),"oval",["#1f3fc4","#3568ff","#6fa3ff","#ffd23f","#122a80"],"none",["yellowtail"],"Tiny, electric blue, picks fights.","Owns exactly one rock."),
 ("butterfly","Butterflyfish",0,(10,22),"disc",["#f2c51d","#ffe04a","#fff6c4","#ffd23f","#22223b"],"eyeband",["snout"],"Flat as a flashcard, twice as yellow.","Front and back are both correct."),
 ("puffer","Pufferfish",1,(12,45),"ball",["#a08643","#dcbf6a","#fffbea","#e3a24b","#5e4a22"],"spots",["spines","smile"],"Gets bigger under pressure.","Exam season, visualized."),
 ("seahorse","Seahorse",1,(5,30),"seahorse",["#d9772b","#ffb347","#ffe2a8","#ff8a5c","#8a3f14"],"none",[],"Stands up straight and holds on.","The memory part of the brain is named after it. Hippocampus."),
 ("lionfish","Lionfish",2,(20,42),"oval",["#8f2f2a","#c9503f","#f8e6d2","#b1382f","#fff3e2"],"whitebands",["mane"],"All spines. Moves like it has never once been late.","Look, do not touch."),
 ("octopus","Octopus",3,(30,120),"octo",["#8a3b8f","#c45db0","#f3b1cf","#a94a9f","#54205c"],"none",[],"Nine brains, and still loses its keys.","Already read your notes. All of them, at once."),
 ("moray","Mnemonic Moray",4,(150,300),"eel",["#0d6b63","#17b39b","#c7ffdf","#ffe14a","#073b3f"],"spots",["teeth","crown"],"When the jaws open wide and there's more jaws inside.","Every Good Boy Deserves Fudge, it hissed."),
 ("hermit","Hermit Crab",0,(3,15),"hermit",["#f0d9b0","#e8623a","#ffb27a","#d9502e","#c9824f"],"none",[],"Rents. Moves out when the place gets small.","Got the deposit back, for once."),
 ("bluetang","Blue Tang",0,(12,31),"tang",["#1a3fa8","#2f6af0","#6f9cff","#2450c8","#101c40"],"none",["swoosh","yellowtail"],"Royal blue, with a painter's palette on its side.","Do not ask it for directions."),
 ("parrotfish","Parrotfish",1,(30,70),"parrot",["#1f9a9a","#3fc9a8","#ffe07a","#ff7fa0","#f25f8a"],"none",["bite","bigscale"],"Eats the reef and leaves a beach behind it.","That white sand you like? Yes."),
 ("mandarin","Mandarinfish",1,(4,8),"mandarin",["#1f4fd0","#2f86f0","#7fd8c0","#2a5ad8","#ff8a2a"],"none",["fancy"],"As long as your thumb, and wearing the whole marker set.","Has never been told to tone it down."),
 ("greenturtle","Green Sea Turtle",2,(80,150),"seaturtle",["#5a6a35","#7fa06a","#f3e7bf","#6a8f5c","#3f5a3c"],"none",[],"Flies slowly back to the beach where it hatched.","Cries salt. It is fine. It says it is fine."),
 ("reefshark","Blacktip Reef Shark",2,(90,180),"shark",["#7a7468","#b5aa98","#f6f1e4","#9a9082","#1f2228"],"none",["blacktips","flankstripe"],"Patrols the shallows with its fins dipped in ink.","Shy, honestly. Loves a schedule."),
 ("seadragon","Leafy Sea Dragon",3,(18,35),"leafy",["#8a6a1f","#d9a83a","#fff0a8","#7fae3f","#c7547a"],"none",[],"Half animal, half salad.","Nobody has ever eaten one, because nobody has ever noticed one."),
 ("cumulative","The Cumulative",4,(180,380),"spidercrab",["#8a2f24","#d8583a","#f6c79a","#b8432f","#ffe0b0"],"none",[],"Everything since week one, on very long legs.","It kept every chapter. So did you, apparently."),
 ("popquiz","Pop Quiz",4,(120,260),"monster",["#c8483e","#ff8a5a","#fff0d0","#ffb83f","#7a1f2a"],"none",["pop"],"It was not there a second ago.","No notes, no phones, no warning."),
 ("oralexam","The Oral Exam",4,(150,300),"clam",["#3f5aa0","#6f8fd0","#cfdcf5","#f2a6c8","#8a4fd0"],"none",[],"Opens wide and waits for you to say something.","You found the pearl. It asked you to elaborate."),
],
"sea": [
 ("sardine","Sardine",0,(12,26),"slim",["#28527a","#8fbcd4","#f2f7fa","#6d9cb8","#1b3654"],"line",[],"Best known for its commute.","Room for one more."),
 ("mackerel","Mackerel",0,(25,60),"torpedo",["#176d6b","#5ec1b0","#f3f6ee","#3f9a90","#0e3f45"],"squiggle",[],"Somebody scribbled on its back.","Holy."),
 ("flying","Flying Fish",0,(15,45),"slim",["#2d3f9b","#6a86e0","#eef1fb","#9fb4f2","#1c2766"],"none",["wings"],"Left the water once and will not stop mentioning it.","Mostly falling, with confidence."),
 ("mahi","Mahi-Mahi",1,(60,180),"mahi",["#1a8f6a","#8fd14f","#ffe04a","#1f7fd1","#125a86"],"spots",["ridge"],"Has a forehead, and has it in three colors.","So good they named it twice."),
 ("squid","Reef Squid",1,(15,60),"squid",["#c44a5a","#f08a86","#ffd6c9","#d95f6b","#6b1d2f"],"none",[],"Writes everything down, in its own ink.","Took excellent notes. All one color."),
 ("swordfish","Swordfish",2,(150,430),"torpedo",["#2a3560","#54689f","#d9deea","#2a3560","#161d3c"],"none",["sword","sail"],"Brings a sword to every conversation.","Always makes its point."),
 ("hammerhead","Hammerhead",3,(200,500),"shark",["#4c5f70","#7f97a8","#eef0ec","#5d7283","#2a3742"],"none",["hammer"],"Everything looks like a nail.","Excellent peripheral vision, poor small talk."),
 ("backlog","The Backlog",4,(900,2400),"whale",["#1f2f55","#3c588f","#cfd8ea","#2c4374","#ffd98a"],"spots",["crown","barnacles"],"You thought it was the horizon.","One card at a time. That is how you eat it."),
 ("moonjelly","Moon Jellyfish",0,(10,40),"moonbell",["#7f9fd8","#c0d5f6","#f4f8ff","#e6b8e0","#e58ac4"],"none",[],"Four pale rings under a see-through umbrella.","Drifted in. Has no further comment."),
 ("pilotfish","Pilot Fish",0,(25,65),"scad",["#2f4f7a","#b5cbe0","#f4f7fa","#4a6a96","#1f3358"],"none",["wideband"],"Escorts sharks, and is somehow never lunch.","Works in security. Snacks provided."),
 ("dolphin","Dolphin",1,(190,380),"dolphin",["#4a6f8f","#8fb4c9","#f0f4f2","#5d86a5","#b5cfdb"],"none",[],"Sleeps with one half of its brain at a time.","Keeps the other half for showing off."),
 ("eagleray","Spotted Eagle Ray",1,(100,300),"ray",["#2a3560","#45558f","#f3f1ea","#35437a","#ffffff"],"none",[],"Flaps like a bird, with white dots all down its back.","Jumps out of the water. Has not explained why."),
 ("greatwhite","Great White Shark",2,(340,600),"jaws",["#55626d","#8594a0","#f7f5f0","#66747f","#3a444e"],"none",["toothy"],"Two notes on a cello, getting faster.","Would like it known that it never saw the film."),
 ("manta","Manta Ray",2,(300,700),"ray",["#232a3a","#3a4358","#f1f0ea","#2c3446","#dfe3ea"],"none",["manta"],"Seven metres across, two horns, eats only specks.","The biggest brain of any fish. Uses it to do loops."),
 ("orca","Orca",3,(500,900),"dolphin",["#14161f","#1c202e","#ffffff","#1b1e2a","#ffffff"],"none",["orca"],"Black tie, white eyepatch, and the whole family is coming.","Technically a dolphin. You may tell it that."),
 ("whaleshark","Whale Shark",3,(600,1300),"whaleshark",["#3f5a78","#5f7f9f","#e8edf0","#4c6a8a","#eaf3f8"],"none",["grid"],"The biggest fish there is. Covered in dots, lives on soup.","No two have the same dots. It checked."),
 ("midterm","The Midterm",4,(1400,2000),"megalodon",["#4a3f4a","#7a6a74","#e8dcc8","#5d4f5c","#d23b34"],"none",["midterm"],"Takes half the semester in one bite.","The red pen is still in there."),
 ("prereq","The Prerequisite",4,(900,1600),"seaturtle",["#6a5f3f","#a39a62","#e9dcb0","#8a8050","#5f7a4a"],"none",["steps"],"You should have met this one first.","Everything else is standing on its back."),
 ("extension","The Extension",4,(1000,2200),"longsquid",["#8a3f5a","#d9708a","#ffd6cc","#b85474","#ffe0a0"],"none",[],"Asked for two more days. Got two more metres.","Longer than when you last looked."),
],
"trench": [
 ("lantern","Lanternfish",0,(4,14),"slim",["#2a2350","#4c4490","#7b77c9","#6a61b5","#7dffd9"],"lights",[],"Carries a row of small lights and good intentions.","Studies with the lamp on."),
 ("hatchet","Hatchetfish",0,(3,12),"hatchet",["#5b6d8f","#b3c4d9","#edf4fa","#7d90b0","#8affff"],"lights",[],"Thin enough to vanish if it turns.","Always looks like you said something shocking."),
 ("dumbo","Glow Jelly",0,(8,40),"jelly",["#7a4bd6","#b58cff","#f0dcff","#ff8ad8","#8affea"],"none",[],"No brain. Doing great.","95 percent water, 5 percent calm."),
 ("viper","Viperfish",1,(20,35),"long",["#15324a","#2b6a86","#5fb0bf","#2f7f95","#8affc9"],"lights",["teeth"],"Teeth too long for its own mouth.","Skipped orthodontics."),
 ("gulper","Gulper Eel",1,(60,100),"eel",["#1c1b33","#3b355c","#6a5b8c","#ff5fa2","#0e0d1c"],"none",["bigmouth"],"Mostly mouth. The rest is an afterthought.","Bites off more than it can chew, every time."),
 ("angler","Anglerfish",2,(20,100),"angler",["#3a2230","#6b3f4d","#a06a68","#83505c","#ffe66b"],"none",["lure","teeth"],"It is also fishing.","Professional respect."),
 ("oarfish","Oarfish",3,(400,1100),"eel",["#7f95ad","#c9d8e6","#f3f8fb","#ff4d5e","#54687f"],"squiggle",["ridge"],"Sailors saw it once and invented the sea serpent.","Metres and metres of not wanting to talk."),
 ("final","The Final",4,(700,1300),"angler",["#0d0c1e","#26203f","#4a3b6b","#ff3d5a","#ff3d5a"],"lights",["lure","teeth","crown"],"Worth forty percent of your grade.","You were ready."),
 ("fangtooth","Fangtooth",0,(6,16),"fang",["#2a2030","#5a4552","#9a7a78","#4a3844","#e8dcc8"],"none",["fangs"],"A grapefruit with two holes in its head to park its bite.","Great smile. Cannot stop."),
 ("isopod","Giant Isopod",0,(18,50),"isopod",["#8a7f8f","#c9bcc4","#f0e4e0","#a597a6","#6f6478"],"none",[],"The bug under your flowerpot, at the size of a cat.","Once went five years without lunch. True story."),
 ("blobfish","Blobfish",1,(15,30),"blob",["#c98a90","#f2b5b0","#ffdcd2","#e0989a","#b5707c"],"none",[],"Voted ugliest animal alive. Looks fine at home.","You would sag too."),
 ("vampiresquid","Vampire Squid",1,(12,30),"cape",["#6a1424","#a82838","#e87a6a","#8a1c2e","#9fe8ff"],"none",[],"Scared? It pulls the cape up over its head.","Drinks no blood. Eats crumbs."),
 ("goblinshark","Goblin Shark",2,(260,400),"goblin",["#b5707f","#e8a5ac","#ffe0dc","#c9838f","#8a3f52"],"none",["blade"],"Pink, with a ruler for a nose and a jaw that jumps out.","Its dentist works at arm's length."),
 ("nautilus","Nautilus",2,(12,25),"nautilus",["#8a3a26","#fbeed6","#fffaf0","#d98a5f","#c2502f"],"none",[],"A spiral of small rooms. It lives in the last one.","Ninety arms, and it will not help you move."),
 ("coelacanth","Coelacanth",3,(120,200),"coela",["#24406a","#3f69a0","#b5cbe0","#345a8c","#e6eef5"],"none",["lobes"],"Declared extinct, then turned up in 1938.","Sixty-six million years late. No note."),
 ("curve","The Curve",4,(900,1800),"kraken",["#3a1f5a","#6f3f9f","#d0a8e8","#55308a","#ffd257"],"none",[],"Nobody beats it. A lucky few move it.","Low at both ends. Most of us are in the middle."),
 ("footnote","The Footnote",4,(300,700),"isopod",["#4f5f6a","#8fa3a8","#e4ece4","#66787f","#e8a23a"],"none",["note"],"Small print at the bottom of everything. It has grown.","Nobody read it. It was on the test."),
 ("incomplete","The Incomplete",4,(1200,2600),"skeleton",["#8fb8c4","#e9efe2","#d5dfd0","#4f7f9a","#7fe8e0"],"none",[],"Parts of it were never handed in.","Still swimming. The rest is coming Friday."),
],
"sky": [
 ("moonfish","Moonfish",0,(20,60),"disc",["#b9bfe0","#e4e7fa","#ffffff","#cfd4f2","#8f97c9"],"spots",[],"Full once a month.","Pulls on the tide. Apologizes."),
 ("cloudfin","Cloudfin",0,(15,45),"oval",["#f5b8cf","#ffe3ec","#ffffff","#ffd0de","#ef8fb1"],"none",["fluffy"],"Soft. Drifts. Occasionally rains.","Weather permitting."),
 ("kitefish","Kitefish",0,(25,70),"disc",["#e8453c","#ffb02e","#ffe9a8","#2f7df6","#1b1a3b"],"quarters",["ribbon"],"Somebody let go of the string.","No one has come asking for it."),
 ("comet","Comet Koi",1,(40,90),"bass",["#241f5c","#4437a8","#8a7cff","#ffcf5a","#fff2a8"],"stars",["fantail","whiskers"],"Comes around every 76 years, or on Thursdays.","Make a wish. It is on a deadline."),
 ("dreamjelly","Dream Jelly",1,(30,120),"jelly",["#2f7df6","#7fc4ff","#e3f6ff","#ffe14a","#ffffff"],"stars",[],"You will forget it by breakfast.","Unless you review it."),
 ("starwhale","Star Whale",2,(800,1900),"whale",["#1a1446","#382a8c","#b9a8ff","#5a48c4","#ffe9a0"],"stars",[],"Sings. The note takes an hour.","Slow is a speed."),
 ("aurora","Aurora Serpent",3,(600,2000),"eel",["#0f4f5c","#1fd1a5","#c9ffd8","#c56bff","#ff6bd0"],"squiggle",["ridge","whiskers"],"People drive north to look at it.","Unrolls itself over the whole sky, then asks if you saw."),
 ("recall","Total Recall",4,(1500,3000),"mola",["#ff8a3d","#ffd23f","#fff6d0","#ff5f7a","#ffffff"],"stars",["crown"],"It remembers everything, including you.","You kept showing up. So did it."),
 ("sunstar","Sunstar",0,(10,40),"star",["#f2a02a","#ffc83f","#fff0a0","#ff8a3a","#ff7a5a"],"none",[],"Nine arms, one face, up before you.","Good morning. It insists."),
 ("papercrane","Paper Cranefish",0,(10,30),"crane",["#b5c6ea","#fbf7ec","#dfe6f6","#8fa8dc","#d8605a"],"none",[],"Fold a thousand of these and you get a wish.","Slightly creased. Flies anyway."),
 ("balloonfish","Balloonfish",1,(20,60),"balloon",["#d83f4a","#f2565a","#ffb0a0","#ffd257","#ffffff"],"none",[],"Left over from a birthday. Still going up.","Will not go near a cactus."),
 ("stormray","Thunderhead Ray",1,(120,300),"ray",["#3f4a66","#6f8cb5","#c9d8ea","#566c94","#ffe14a"],"none",["cloud"],"Grey and flat. Count the seconds after it flashes.","Rained on a picnic. Meant to."),
 ("moondolphin","Moon Dolphin",2,(180,300),"dolphin",["#8f95c9","#d5d8f5","#ffffff","#a9afe0","#ffe9a0"],"none",["moon"],"Bent like a crescent. Jumps over the real one.","One small leap. Then several more."),
 ("nebula","Nebula Jelly",2,(100,400),"nebula",["#3a1f6a","#8a3fb0","#ff8fc8","#5f6ae8","#7fe8ff"],"none",[],"Where stars are born, with tentacles.","Takes a million years to say hello."),
 ("islandturtle","Island Turtle",3,(900,2500),"seaturtle",["#4f7a6a","#7fae8a","#f3e4b5","#5f9478","#3f6a58"],"none",["island"],"Every map puts this island somewhere else.","Whoever lives in the hut has stopped asking."),
 ("thesis","The Thesis",4,(2500,4000),"dragon",["#8a2430","#d8483f","#ffe0a0","#ffb52e","#ffe9b0"],"none",[],"Took years, has chapters, breathes fire.","You defended it. It defended back."),
 ("valedictorian","The Valedictorian",4,(1200,2200),"phoenix",["#e8432f","#ff8a2a","#ffd84a","#ffb52e","#fff0b0"],"none",[],"Burns out, gives a short speech, rises again.","Would like to thank its parents. Both on fire."),
 ("summer","Summer Break",4,(1500,3200),"ray",["#e8952a","#ffc23f","#fff0b5","#ff7f5a","#ff5f8a"],"none",["shades"],"Everybody is waiting for it. Always three weeks away.","No alarm tomorrow."),
]}
HY = [
 ("marigill","Marigill",2,(12,30),"oval",["#c74b8f","#ff9a3d","#ffe9a3","#ff6fa5","#7a2560"],"scales",["fantail"],"","Goldfish patience, bluegill appetite.",["goldfish","bluegill"],0),
 ("kingtrout","Sunset Char",2,(40,90),"torpedo",["#6b2a6f","#ff6b57","#ffd07a","#ff8f4a","#ffe9b0"],"trout",["hookjaw"],"","Swims upstream, but on its lunch break.",["trout","salmon"],1),
 ("jester","Jesterpuff",3,(10,35),"ball",["#e6392f","#ff8a2a","#fffbea","#ffd23f","#ffffff"],"whitebands",["spines","smile"],"","Inflates at its own jokes.",["clownfish","puffer"],2),
 ("banner","Bannersail",3,(120,300),"torpedo",["#123a7a","#26a7c9","#e7fbff","#ffd23f","#0b2350"],"squiggle",["sword","sail"],"","Parade of one.",["mackerel","swordfish"],3),
 ("chandelier","Chandelier",3,(20,80),"angler",["#2b2466","#5a4fc0","#a9a1ff","#7dffd9","#ffe66b"],"lights",["lure"],"","Finally, enough light to read by.",["lantern","angler"],4),
 ("eclipse","Eclipse Koi",3,(50,110),"bass",["#14122e","#241f4d","#ffcf5a","#ffb02e","#ffd98a"],"patches",["fantail","whiskers"],"","Do not look directly at it.",["koi","comet"],5),
]
# Only bite while the tide is high. Rarity 1 needs tide 2, rarity 2 tide 3, rarity 3 tide 4 and the legend tide 5.
TIDE = [
 ("nightowl","Night Owlfish",1,(20,55),"owl",["#352f56","#665a94","#ece3f4","#4d4578","#ffc93a"],"none",[],"Awake long after everyone else. Both lamps on.","Says who. Exactly who."),
 ("candle","Candlefish",1,(10,30),"candle",["#dba45a","#f3d79c","#fff4d4","#ff7a33","#ffd050"],"none",[],"Burning at both ends, happily.","Good for one more chapter."),
 ("coffee","Espresso Eel",2,(40,120),"espresso",["#2f1912","#5a3322","#cf9660","#b8503a","#ffb44e"],"none",[],"Small, dark, and up all night.","Do not feed after midnight. It will not matter."),
 ("bookworm","Bookworm Eel",2,(60,160),"bookworm",["#4f7a3a","#93b850","#eef0b8","#5c8a44","#c8342e"],"none",[],"Has eaten the whole syllabus. Literally.","Went cover to cover, then ate the cover."),
 ("encore","The Encore",3,(90,200),"encore",["#8a2050","#dd5a84","#ffe3d0","#b81f3c","#ffcf4a"],"none",[],"Thought the show was over. It was not.","Came back out because you did."),
 ("extracredit","Extra Credit",4,(1200,2200),"moondragon",["#1b2a63","#2f4c9e","#86e0d0","#ffc23a","#ffeeb0"],"none",[],"Nobody asked for this one. It brought the moon.","Worth more than the whole test."),
]
MULT = {0:1, 1:1.8, 2:4, 3:10, 4:40}
BASE = [8, 13, 21, 34, 54, 84]
fish = []
def add(t, loc, li, par=None):
    i,n,r,ln,b,p,pt,ex,cl,no = t
    d = dict(id=i,name=n,loc=loc,r=r,len=ln,body=b,pal=p,pat=pt,ex=ex,clue=cl,note=no,v=round(BASE[li]*MULT[r]))
    if par: d["parents"] = par
    fish.append(d)
for li, L in enumerate(LOCS):
    assert len(S[L[0]]) == (19 if L[0] == "sea" else 18) and sum(t[2] == 4 for t in S[L[0]]) == 4
    for t in sorted(S[L[0]], key=lambda t: t[2]): add(t, L[0], li)  # the journal goes from common to legendary
for h in HY: add(h[:10], "hybrid", h[11], h[10])
for t in TIDE: add(t, "tide", 3)
assert len({f["id"] for f in fish}) == len(fish) == 121
cat = dict(
 fish=fish,
 locs=[dict(id=a,name=b,cost=c,note=d) for a,b,c,d in LOCS],
 rarity=["Common","Uncommon","Rare","Epic","Legendary"],
 quality=["Plain","Bright","Gleaming","Splendid","Radiant","Mythic"],
 qmult=[1,1.6,2.6,4.5,8,15],
 morphs={
  "albino":dict(name="Albino",mult=2.5), "ink":dict(name="Ink",mult=2.5), "calico":dict(name="Calico",mult=3),
  "ghost":dict(name="Glass",mult=4), "gold":dict(name="Gilded",mult=5), "neon":dict(name="Neon",mult=5),
  "galaxy":dict(name="Galaxy",mult=12)},
 # w is the chance among mutants. The two with w=0 only come from a lucky card.
 mutants=[
  dict(id="slime",name="Slime",w=20,mult=2.5,note="Leaves a trail. Regrets nothing."),
  dict(id="zombie",name="Zombie",w=20,mult=2.5,note="Stayed up too late, once."),
  dict(id="cyclops",name="Cyclops",w=16,mult=3,note="One eye, always on you."),
  dict(id="twohead",name="Two-Headed",w=14,mult=3.5,note="Both heads think the answer is C."),
  dict(id="crystal",name="Crystal",w=12,mult=4,note="Formed under pressure. Finals week."),
  dict(id="storm",name="Storm",w=10,mult=4.5,note="Do not pet with wet hands."),
  dict(id="magma",name="Magma",w=8,mult=5,note="Runs hot. Keeps the lagoon warm."),
  dict(id="glitch",name="Glitch",w=0,mult=8,note="F1SH NOT F0UND."),
  dict(id="void",name="Void",w=0,mult=10,note="You look into it. It looks into you."),
 ],
 # Who sits on the dock. `cost` is paid in coins; `stat` and `n` are earned by playing.
 chars=[
  dict(id="otter",name="Otter",note="Was here first."),
  dict(id="duck",name="Duck",cost=400,note="Technically cheating at fishing."),
  dict(id="frog",name="Frog",stat="streak",n=7,how="Study 7 days in a row",note="Patient. Suspiciously patient."),
  dict(id="cat",name="Cat",stat="mutants",n=3,how="Find 3 kinds of mutant",note="Only here for the fish."),
  dict(id="capybara",name="Capybara",cost=6000,note="Exams do not worry it."),
  dict(id="raccoon",name="Raccoon",stat="dex",n=60,how="Meet 60 species",note="Your snacks are gone."),
  dict(id="axolotl",name="Axolotl",stat="hatched",n=10,how="Hatch 10 eggs",note="Has never once stopped smiling."),
  dict(id="penguin",name="Penguin",stat="cards",n=2500,how="Study 2,500 cards",note="Dressed for the viva."),
 ],
 baits=[
  dict(id="worm",name="Worm",cost=0,q=[.76,.19,.045,.005,0,0],luck=0,note="Free. Endless. Fine."),
  dict(id="cricket",name="Cricket",cost=60,q=[.50,.34,.13,.027,.003,0],luck=.15,note="Livelier than you before coffee."),
  dict(id="shrimp",name="Shrimp",cost=220,q=[.26,.36,.26,.10,.018,.002],luck=.35,note="Fish call this fine dining."),
  dict(id="squidlet",name="Squidlet",cost=750,q=[.08,.27,.35,.22,.07,.01],luck=.6,note="Glistens. So will your catch."),
  dict(id="glowworm",name="Glowworm",cost=2600,q=[0,.10,.32,.35,.18,.05],luck=1.0,note="The best chance at Mythic."),
 ],
 baitPack=10,
 upgrades=dict(
  # the id "hook" is kept for old saves; players see a reel
  rod=dict(name="Rod",note="Fish bite sooner, and rarer ones do",costs=[250,1300,6000,21000,65000,190000,450000,1000000],
   tiers=["Twig Rod","Willow Rod","Bamboo Rod","Copper Rod","Lighthouse Rod","Coral Rod","Moonlit Rod","Comet Rod","The Answer Key"]),
  hook=dict(name="Reel",note="Sometimes lands two fish at once",costs=[180,900,4500,16000,50000,150000]),
  tank=dict(name="Lagoon",note="Room for more fish",costs=[150,1000,5000,18000,55000,160000],slots=[5,8,11,14,18,22,26]),
  nest=dict(name="Nest",note="Brood more eggs at once",costs=[2500,25000],slots=[1,2,3])),
 decor=[
  dict(id="grass",name="Eelgrass",cost=60), dict(id="coral",name="Coral",cost=180),
  dict(id="cards",name="Lost Flashcards",cost=350), dict(id="lamp",name="Desk Lamp",cost=900),
  dict(id="brain",name="Brain Coral",cost=1800), dict(id="castle",name="Sandcastle",cost=3500),
  dict(id="ship",name="Paper Boat Wreck",cost=9000), dict(id="arch",name="Moon Gate",cost=24000),
  dict(id="globe",name="Old Globe",cost=1200), dict(id="clock",name="Stopped Clock",cost=5500),
  dict(id="skull",name="Anatomy Skull",cost=14000), dict(id="organ",name="Pipe Organ Vents",cost=40000),
  dict(id="lighthouse",name="Toy Lighthouse",cost=70000), dict(id="dino",name="Fossil",cost=120000),
  dict(id="lantern",name="Paper Lanterns",pearls=12), dict(id="music",name="Music Box",pearls=20),
  dict(id="telescope",name="Telescope",pearls=30), dict(id="throne",name="Shell Throne",pearls=45),
  dict(id="observatory",name="Tiny Observatory",pearls=70), dict(id="whale",name="Whale Bones",pearls=100)],
 # Worn on the dock. `cost` is coins, `pearls` is pearls, `streak` comes from a streak gift and is never sold.
 hats=[
  dict(id="beanie",name="Beanie",cost=300), dict(id="headphones",name="Headphones",cost=900), dict(id="flower",name="Flower Crown",cost=2200),
  dict(id="chef",name="Chef Hat",cost=5000), dict(id="cowboy",name="Cowboy Hat",cost=11000), dict(id="viking",name="Viking Helmet",cost=26000),
  dict(id="tophat",name="Top Hat",cost=60000), dict(id="frogcap",name="Frog Hat",pearls=10), dict(id="wizard",name="Wizard Hat",pearls=25),
  dict(id="diver",name="Diving Helmet",pearls=40), dict(id="halo",name="Halo",pearls=60),
  dict(id="party",name="Party Hat",streak=7), dict(id="pirate",name="Pirate Hat",streak=30), dict(id="laurel",name="Laurel Wreath",streak=100), dict(id="crown",name="Tide Crown",streak=365)],
 bobbers=[
  dict(id="duckling",name="Rubber Duck",cost=250), dict(id="cherry",name="Cherry",cost=700), dict(id="mushroom",name="Mushroom",cost=1800),
  dict(id="donut",name="Donut",cost=4000), dict(id="dice",name="Die",cost=9000), dict(id="eyeball",name="Eyeball",cost=20000),
  dict(id="teapot",name="Teapot",cost=45000), dict(id="moon",name="Little Moon",pearls=8), dict(id="ghost",name="Ghost",pearls=18), dict(id="ufo",name="UFO",pearls=35),
  dict(id="flame",name="Flame",streak=14), dict(id="star",name="Falling Star",streak=60)],
 streak=[dict(n=3,pearls=3),dict(n=7,pearls=5,hat="party"),dict(n=14,pearls=8,bob="flame"),dict(n=21,pearls=10),dict(n=30,pearls=15,hat="pirate"),
  dict(n=45,pearls=18),dict(n=60,pearls=22,bob="star"),dict(n=80,pearls=25),dict(n=100,pearls=40,hat="laurel"),dict(n=150,pearls=45),
  dict(n=200,pearls=55),dict(n=300,pearls=70),dict(n=365,pearls=100,hat="crown")],
 # cards past the start of the tide for levels 1 to 5, and the pearls each level leaves behind
 tide=dict(at=[0,10,25,45,70],pearls=[1,1,2,3,5]),
 roll=dict(at=[10,25,50,100],pull=[5,10,15,20]),
)
out = os.path.join(os.path.dirname(__file__), "..", "addon", "web", "catalog.json")
json.dump(cat, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(fish), "species")
