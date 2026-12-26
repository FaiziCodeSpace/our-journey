/**
 * The question bank: 3 kinds, one per line. Add your own at the END of a list.
 *
 * ASK    question | 😀 answer | 😀 answer | ...
 * PICKS  😀 this | 😀 that          (the # line above says what's being asked)
 * WHO    ends the sentence "Who is more likely to ..."
 *
 * Words in {curly} change with the reader, so the person it's about sees
 * "What makes you laugh?" and the other sees "What makes her laugh?":
 *   {S} you/she  {O} you/her  {P} your/her  {do} do/does  {are} are/is
 *   {have} have/has  {s} adds the s in "she loves"  {ME} him/you  {MY} his/your
 */
const ASK = `
What cheers {O} up the fastest?|🍕 Food|📞 A long call|🎵 Music|🛌 Sleep
What {do} {S} do when {S} {are} angry?|🤐 Go quiet|🗣️ Say it out loud|😭 Cry|🙂 Say "I'm fine"
What would {S} grab first at a party?|🍔 The food|📸 A photo|💺 A seat|🚪 The exit
Which superpower would {S} pick?|🕊️ Flying|👻 Being invisible|🧠 Reading minds|⚡ Teleporting
Where would {S} go with a free ticket?|🏖️ A beach|🏔️ The mountains|🌆 A big city|🏛️ Somewhere old
How {do} {S} show love the most?|💬 Sweet words|⏰ Time together|🎁 Gifts|🤗 Hugs
What {do} {S} do when {S} can't sleep?|📱 Scroll|💭 Overthink|🎧 Listen to something|💌 Text {ME}
What's {P} favourite season?|🌸 Spring|☀️ Summer|🍂 Autumn|❄️ Winter
What's {P} comfort food?|🍚 Biryani|🍕 Pizza|🍰 Something sweet|🍲 Home food
How {do} {S} like {P} chai?|💪 Strong|🥛 Milky|🍬 Extra sweet|☕ Coffee instead
What scares {O} the most?|🕷️ Insects|🌑 The dark|💔 Losing someone|📝 Exams and results
What kind of movie {do} {S} pick?|😂 Funny|💕 Romantic|💥 Action|👻 Scary
Someone gives {O} a million. What's first?|✈️ Travel|🏠 A house|💼 A business|👨‍👩‍👧 Give it to family
Who {do} {S} tell good news to first?|💗 {ME}|👩 Mum|🧑‍🤝‍🧑 A friend|👧 A sibling
What's {P} dream date?|🍝 Fancy dinner|🚗 Long drive|👩‍🍳 Cooking together|🌌 Watching stars
How {do} {S} say sorry?|💬 Just say it|😜 With a joke|🍫 With food|⏳ Wait for it to pass
How {were} {S} in school?|🏆 Topper|🤡 Class clown|🤫 The quiet one|😈 The troublemaker
How full is {P} phone battery, usually?|🔋 Nearly full|🙂 About half|🪫 Almost dead|🔌 Always charging
What's {P} messiest thing?|👗 The wardrobe|🖥️ The desk|📱 The phone gallery|🎒 The bag
What {do} {S} do at weddings?|💃 Dance|🍽️ Eat|📸 Take photos|😴 Wait to go home
Which pet would {S} get?|🐱 A cat|🐶 A dog|🐦 A bird|🙅 No pets
How long {do} {S} take to get ready?|⚡ 10 minutes|🙂 Half an hour|💄 An hour|♾️ Forever
What {do} {S} order at a restaurant?|🔁 The same thing always|🆕 Something new|👀 The same as {ME}|💸 The cheapest thing
How {are} {S} during a scary movie?|😎 Totally calm|🙈 Hiding|😂 Laughing|🏃 Already left
What's the best present for {O}?|✂️ Something handmade|💎 Something expensive|🧳 A surprise trip|⏰ {MY} time
What annoys {O} the most?|😋 Loud chewing|🐌 Late replies|✋ Being interrupted|🤥 Lies
Who {are} {S} in a group of friends?|📋 The planner|🤣 The funny one|👂 The listener|⏰ The late one
Rainy day! What {do} {S} do?|🥟 Chai and pakoras|😴 Sleep|💃 Go out in the rain|📺 Watch something
What {do} {S} do first in the morning?|📱 Check the phone|🤲 Pray|⏰ Snooze the alarm|💧 Drink something
How {are} {S} with money?|🐷 Save it|🛍️ Spend it|🎢 Save, then one big buy|🤷 No idea where it goes
Which life would {S} choose?|🧙 Wizard|🦸 Superhero|🕵️ Detective|🏴‍☠️ Pirate
What's hardest for {O} to say?|🙏 Sorry|🆘 Help me|🙅 No|🥺 I miss you
Surprise party! What {do} {S} do?|🥳 Love it|😭 Cry|🫣 Hide|😏 "I knew it"
What's {P} dream home?|🏙️ A city flat|🌳 A house with a garden|🏔️ A mountain cabin|🌊 A house by the sea
What {do} {S} do when {S} miss{es} {ME}?|🖼️ Look at photos|💌 Text|📖 Read old chats|🙃 Stay busy
What's {P} best school subject?|➗ Maths|🔬 Science|📚 Languages|🎨 Art
Which chore {do} {S} hate most?|🍽️ Dishes|🧺 Laundry|🧹 Sweeping|🍳 Cooking
How {do} {S} feel about speaking on a stage?|🎤 Love it|😅 Nervous but okay|😱 Terrified|🙅 Never doing it
How {do} {S} text?|⚡ Fast replies|📜 Long messages|👌 One word|🎙️ Voice notes
What's {P} most used emoji?|😂 Laughing|❤️ Heart|😭 Crying|🙂 Little smile
What would {S} change first?|🦁 More confidence|⏰ More discipline|😤 Less temper|👑 Nothing at all
What {are} {S} proudest of?|💼 {P} work|👨‍👩‍👧 {P} family|📈 How far {S} came|💗 {P} kind heart
How {do} {S} decide things?|💓 Gut feeling|📝 A list|🗣️ Ask someone|⏳ Decide later
When {are} {S} most awake?|🌅 Morning|☀️ Afternoon|🌆 Evening|🌙 Late night
No internet for a day! What {do} {S} do?|📖 Read|😴 Sleep|🌳 Go outside|😱 Panic
Which compliment melts {O}?|🧠 "You're smart"|😍 "You look great"|😂 "You're funny"|💗 "You're kind"
What's {P} guilty pleasure?|🍟 Junk food|📺 Silly shows|🛍️ Online shopping|🫖 Gossip
How {do} {S} like birthdays?|🎉 Celebrate all week|🕯️ Small and cosy|🤷 Forget about it|😌 Pretend not to care
What would friends call {O}?|🤝 Loyal|🤪 Crazy|😌 Calm|🤓 Smart
Someone says "we need to talk". What {do} {S} do?|😱 Panic|🤔 "What did I do?"|😜 Make a joke|😌 Stay calm
How {do} {S} travel?|📋 Everything planned|🎲 Total chaos|🍜 Here for food|📸 Here for photos
What {do} {S} daydream about?|🔮 The future|💑 Us|💰 Being rich|🍔 Food
How badly {do} {S} want to win games?|🔥 Must win|😏 Only against {ME}|🙂 A little|😌 Don't care
What's {P} worst habit?|⏳ "I'll do it later"|🐌 Being late|🍪 Eating too much|📱 Always on the phone
Which job would {S} be terrible at?|👨‍🍳 Chef|👩‍🏫 Teacher|🧮 Accountant|🩺 Doctor
Which job would {S} love for one day?|✈️ Pilot|🎬 Movie star|🦁 Zookeeper|👑 President
What makes {O} cry?|🎬 Sad movies|💢 Fights|🥹 Happy moments|🧊 Nothing
What {do} {S} wear most?|🧸 Comfy clothes|👔 Neat and ironed|🥻 Traditional|🧺 Whatever is clean
How {are} {S} in the kitchen?|👩‍🍳 Love it|😐 Only if needed|🔥 Burn water|😋 Just taste
How {do} {S} sing?|🎤 Full concert|🤏 Very quietly|🚿 Only in the shower|🤐 Never
What {do} {S} forget the most?|🎂 Birthdays|🔑 Where things are|🏷️ Names|💊 To drink water
New city! What's first?|🍜 Find food|📍 See the famous place|🗺️ Get lost|🛏️ Nap at the hotel
Someone criticises {O}. What {do} {S} do?|💭 Think about it for days|🔧 Fix it|⚔️ Argue|🤷 Ignore it
How {are} {S} when {S} {are} sick?|🎭 Very dramatic|😤 "I'm fine"|🥺 Want to be babied|😴 Sleep it off
What does {P} room look like?|✨ Super clean|🙂 A little messy|🌪️ A disaster|🕯️ Cosy
Plans got cancelled! How {do} {S} feel?|🎉 Secretly happy|😢 Sad|📅 Make a new plan|😴 Nap time
What {are} {S} pickiest about?|🍽️ Food|👯 Friends|👗 Clothes|🧼 Cleaning
What would {S} love to drive?|🏎️ Sports car|🚙 Big jeep|🏍️ Heavy bike|❄️ Anything with AC
What's {P} favourite time of day?|🌅 Sunrise|🍛 Lunch time|🌇 Sunset|🌙 Midnight
How {are} {S} with secrets?|🔒 Never tell|☝️ Tell one person|😏 Give hints|📢 Oops
What weather makes {O} happiest?|☀️ Sunny|☁️ Cool and cloudy|🌧️ Rain|❄️ Snow
Someone compliments {O}. What {do} {S} do?|☺️ Blush|😂 Joke about it|💅 "I know"|💬 Compliment back
Which app would {S} never delete?|💬 WhatsApp|▶️ YouTube|📷 Instagram|🗺️ Maps
What snack {do} {S} reach for?|🥨 Salty|🍫 Sweet|🌶️ Spicy|🍎 Healthy
What {do} {S} do in the shower?|🎤 Sing|💡 Think of ideas|🥊 Win old arguments|🧼 Just wash
What would {S} like more of right now?|💰 Money|⏰ Time|😴 Sleep|🤗 Hugs
How old {do} {S} feel inside?|🧒 Five|🎓 Eighteen|🙂 {P} real age|👵 Eighty
What kind of parent would {S} be?|👮 Strict|🎈 Fun|😟 Worried|🧸 Too soft
How many alarms {do} {S} need?|1️⃣ Just one|3️⃣ Three|🔟 Ten|🌞 Wake up without one
What matters most to {O}?|🕊️ Freedom|👨‍👩‍👧 Family|🏆 Success|😌 Peace
Invisible for a day! What {do} {S} do?|😜 Prank people|👀 Spy a little|🍩 Free food|🤫 Enjoy the quiet
What would {S} never eat?|🍣 Raw fish|🦗 Insects|🍍 Pineapple pizza|😋 Try anything
What {do} {S} like most about us?|😂 How we laugh|💬 How we talk|🤝 How we make up|✨ What we dream
What did {S} think when we first talked?|😅 "This is trouble"|😍 "So cute"|🤨 "A bit strange"|🙂 "Nothing special... yet"
When {do} {S} think about {ME}?|♾️ All day|🌙 At night|📳 When the phone buzzes|💭 Even in dreams
What {do} {S} love most about {ME}?|💗 {MY} heart|😂 {MY} jokes|😍 {MY} face|🧠 {MY} mind
What would {S} call {ME}?|🍯 Something sweet|🤪 Something silly|🏷️ {MY} real name|🍩 A food name
We finally meet! What {do} {S} do first?|🤗 Hug for 5 minutes|😭 Cry|📸 Take a photo|🙈 Get shy
What will our home always have?|🍕 Too much food|🎵 Music|🐾 A pet|😂 Laughing
What will we fight about at home?|❄️ The AC|🍽️ The dishes|🍔 What to eat|📺 The TV
What's the best surprise for {O}?|🚪 {ME} at the door|✍️ A handwritten letter|🍕 Food delivery|🎙️ A long voice note
Which trip should we take?|🏔️ The mountains|🏖️ A beach|🕌 Turkey|❄️ Somewhere snowy
Bad day. What {do} {S} need from {ME}?|💡 Advice|👂 Just listen|😂 Jokes|🤗 A hug
What's always in {P} dream fridge?|🍰 Dessert|🥤 Cold drinks|🍚 Leftover biryani|🥗 Healthy things
What photos {do} {S} take most?|🤳 Selfies|🍔 Food|🌇 The sky|📱 Screenshots
What {do} {S} do with old gifts?|📦 Keep them all|🙂 Use them daily|🔍 Lose them|🔒 Hide them safely
How {are} {S} at bargaining?|🏆 Expert|💸 Pay the price|🚶 The walk-away trick|🙈 Too shy
What {do} {S} do on a perfect day off?|🛋️ Nothing at all|🏃 Lots of things|👯 See friends|💑 Be with {ME}
Which tiny thing makes {O} smile?|🛏️ A cold pillow|🥖 Fresh bread|🎵 A good song|💌 A text from {ME}
How spicy {do} {S} like food?|🔥 More please|🥵 Crying but eating|🥛 Need milk|🙅 No spice
How would {S} do in a zombie attack?|🦸 Lead everyone|🫣 Hide|🧟 First one gone|🏃 Come find {ME}
What did {S} want to be as a kid?|🩺 Doctor|✈️ Pilot|👩‍🏫 Teacher|🌟 Famous
Which sound {do} {S} love?|🌧️ Rain|😂 Laughter|🤫 Silence|🌊 Waves
Which smell {do} {S} love?|🌧️ Rain on the ground|☕ Coffee|🌸 Perfume|🍞 Baking
What would {S} learn in one second?|🗣️ A language|🎸 An instrument|🥋 Karate|👨‍🍳 Cooking
What {do} {S} hide the best?|😢 Being sad|😒 Being jealous|🤩 Being excited|🍫 Snacks
How {do} {S} feel about exercise?|💪 Every day|📅 "Starting Monday"|🚶 Walking counts|🛋️ No thanks
What's {P} texting crime?|👀 Seen, no reply|🤪 Too many emojis|⌨️ Typos|💬 Ten messages in a row
{ME} call{s2} at 3 am. What {do} {S} do?|⚡ Answer right away|😱 Panic, then answer|😴 Sleep through it|🌙 Already awake
Lost on the road! What {do} {S} do?|🙋 Ask someone|🗺️ Trust the map|🧭 Trust {P} feeling|📞 Call {ME}
What's {P} best breakfast?|🍳 Paratha and egg|🥣 Cereal|☕ Just chai|🙅 Skip it
Which dessert wins for {O}?|🍩 Gulab jamun|🍦 Ice cream|🎂 Chocolate cake|🍮 Kheer
Which drink wins for {O}?|☕ Chai|🥤 Cold soda|🧃 Fresh juice|🥛 Lassi
Which fruit wins for {O}?|🥭 Mango|🍓 Strawberry|🍉 Watermelon|🍌 Banana
Which colour is the most "{O}"?|🖤 Black|💙 Blue|🩷 Pink|🤍 White
Which animal {are} {S}?|🐱 Cat|🦁 Lion|🦉 Owl|🐼 Panda
How {do} {S} study for exams?|📚 Weeks before|🌙 One night before|🤲 Just pray|📝 Copy notes
How {do} {S} feel about surprises?|🥳 Love them|🎁 Only giving them|😖 Hate them|🤔 Depends
What makes a place feel like home to {O}?|👨‍👩‍👧 The people|🍲 The food|🛏️ {P} own bed|🤫 The quiet
How {do} {S} show {S} care{s}?|📱 Checking in|🛠️ Doing things|😜 Teasing|🍽️ Feeding people
What would {P} robot do?|🧹 Clean|🍳 Cook|💼 Do the work|🧸 Be a friend
How {do} {S} watch a series?|🌙 All in one night|1️⃣ One a day|⏩ Skip to the end|😴 Fall asleep
Which hug is the best for {O}?|🧸 Long and tight|🔙 From behind|⚡ Quick and warm|♾️ Never let go
What {do} {S} want to be better at?|💰 Saving money|👂 Listening|🌅 Waking up early|😌 Staying calm
What gives {O} energy?|👯 People|🧘 Being alone|☕ Chai or coffee|🎵 Music
What {do} {S} miss about being a kid?|🎈 No worries|👫 Old friends|☀️ Summer holidays|🧸 Toys
{ME} cooked, and it's bad. What {do} {S} do?|😬 Tell the truth|😶 Eat it quietly|🤏 Drop hints|😋 "Delicious!"
What would make {O} say yes at once?|🍔 Food|🚗 A road trip|😏 A dare|🥺 Puppy eyes
A spider! What {do} {S} do?|😱 Scream|🫙 Save it|📞 Call for help|🏠 Leave the house to it
How {do} {S} pack a bag?|📝 With a list|🧳 Take everything|⏰ 10 minutes before|🔌 Forget the charger
What {do} {S} say the most?|👌 "Okay"|❓ "What?"|😂 "Haha"|🍔 "I'm hungry"
What would {S} never lend?|📱 {P} phone|👕 {P} clothes|💰 Money|🔌 {P} charger
Which part of our calls {do} {S} love?|👋 Saying hello|💬 Random talk|🤫 The quiet part|🥺 Not hanging up
`;

const PICKS = `
# Which one {do} {S} like more?
🍇 Grapes|🍊 Oranges
🍎 Apple|🍌 Banana
🥔 Chips|🥜 Nuts
🌽 Corn on the cob|🍠 Sweet potato
🍋 Lemon|🌱 Mint
🧃 Juice|🥤 Soda
🍗 Chicken tikka|🍢 Seekh kebab
🧆 Chaat|🥟 Dumplings
🥘 Haleem|🍲 Nihari
🍯 Jalebi|🧁 Cupcake
🥥 Coconut|🍍 Pineapple
🐼 Panda|🐨 Koala
🦊 Fox|🐺 Wolf
🐘 Elephant|🦒 Giraffe
🦜 Parrot|🦉 Owl
🌵 Cactus|🌴 Palm tree
🌊 Waves|🏞️ Rivers
🏰 Castles|🛖 Cottages
🎻 Violin|🎹 Piano
🥁 Drums|🎸 Guitar
♟️ Chess|🎲 Ludo
🏸 Badminton|🏓 Table tennis
🛼 Skating|🛹 Skateboarding
💙 Blue|💚 Green
🩷 Pink|💜 Purple
❤️ Red|🧡 Orange
☕ Tea|🍵 Coffee
🏖️ Beach|🏔️ Mountains
🍫 Sweet|🥨 Salty
🐱 Cats|🐶 Dogs
☀️ Summer|❄️ Winter
🌆 City|🌾 Village
🍕 Pizza|🍔 Burger
🍚 Biryani|🍲 Karahi
🌧️ Rain|⛄ Snow
🌅 Sunrise|🌇 Sunset
💐 Flowers|🍫 Chocolate
🥇 Gold|🥈 Silver
🖤 Black|🤍 White
🍦 Ice cream|🎂 Cake
🥭 Mango|🍓 Strawberry
🥟 Samosa|🧅 Pakora
🫓 Naan|🍚 Rice
🌶️ Spicy|🍼 Mild
🍅 Ketchup|🌿 Chutney
🍢 Street food|🍽️ Restaurant food
🍳 Breakfast|🌙 Dinner
🍫 Chocolate|🍦 Vanilla
🍿 Popcorn|🍟 Fries
🍮 Kheer|🍩 Gulab jamun
🫓 Paratha|🍞 Toast
🍳 Fried egg|🥚 Boiled egg
🏏 Cricket|⚽ Football
🎲 Board games|🎮 Video games
👟 Sneakers|🩴 Sandals
👖 Jeans|🥻 Traditional clothes
🎶 Old songs|🎧 New songs
😢 Sad songs|💃 Happy songs
🐭 Cartoons|🌍 Documentaries
🦸 Heroes|🦹 Villains
🪄 Magic|🔬 Science
🚀 Space|🐙 The ocean
🌹 Rose|🌻 Sunflower
🦁 Lion|🦅 Eagle
🐬 Dolphin|🐧 Penguin
🐰 Rabbit|🐢 Turtle
🦋 Butterfly|✨ Firefly
🌞 Sun|🌙 Moon
🌸 Spring|🍂 Autumn
⛈️ Thunderstorm|🌌 Clear night
🌲 Forest|🏜️ Desert
🍝 Pasta|🍜 Noodles
🍗 Chicken|🥩 Beef
🥣 Soup|🥗 Salad
🥤 Milkshake|🥛 Lassi
🍩 Doughnut|🍪 Cookie
🧀 Cheese|🥜 Peanut butter
🍯 Honey|🍬 Sugar
🎢 Roller coaster|🎡 Big wheel
👻 Haunted house|🪞 Mirror maze
🪁 Flying kites|🏰 Sandcastles
🔥 Bonfire|🎬 Movie night
🎤 Karaoke|❓ Quiz night
🕯️ Candles|💡 Fairy lights
🪴 Plants|🐾 Pets
🧥 Jacket|👕 Hoodie
⌚ Watch|📿 Bracelet
💍 Ring|📿 Necklace
🌈 Bright colours|🌑 Dark colours
🚗 Car|🏍️ Bike
✈️ Plane|🚆 Train
🏛️ Museum|🛍️ Market
🎡 Theme park|🦁 Zoo
🌙 Eid morning|🎆 Eid night
🌿 Mehndi|🥁 Baraat
➗ Maths|📚 English
# What would {S} rather do?
🍜 Try a new place|🍽️ Go to the usual place
🌃 Walk at night|🌄 Walk in the morning
🎭 Act in a play|🎬 Sit in the audience
🧁 Bake a cake|🍰 Buy a cake
🎨 Paint a picture|🧱 Build something
🏕️ Camp in the woods|🏙️ Party in the city
🐪 Ride a camel|🐎 Ride a horse
🧊 Be too cold|🔥 Be too hot
🤿 Dive in the sea|🪂 Jump from a plane
📺 Watch cricket on TV|🏟️ Go to the stadium
🧳 Travel with friends|💑 Travel with {ME}
🎤 Tell a joke|😂 Hear a joke
🧹 Wash the dishes|🧺 Fold the clothes
🚌 Take the bus|🛺 Take a rickshaw
🌱 Grow vegetables|🌷 Grow flowers
🕰️ Have more time|💵 Have more money
📚 Learn a new thing|🎮 Play a new game
🎟️ Go to a concert|🎞️ Go to the cinema
🗻 Climb a mountain|🛶 Cross a lake
🥇 Win alone|🤝 Lose together
📞 Call|💬 Text
🍳 Cook|🛵 Order food
📖 Read the book|🎬 Watch the movie
🏠 Stay in|🚶 Go out
💰 Save money|🛍️ Spend money
💃 Dance|🎤 Sing
👂 Listen|🗣️ Talk
🎁 Give a gift|🎀 Get a gift
📸 Take the photo|🤳 Be in the photo
😴 Take a nap|💪 Keep going
🏃 Run|🚶 Walk
🏊 Swim|🚴 Cycle
🥾 Hike|🏖️ Lie on the beach
⛺ Sleep in a tent|🏨 Sleep in a hotel
🗺️ Follow a plan|🎲 See what happens
👑 Lead|🙋 Follow
❓ Truth|😈 Dare
🔁 Watch an old favourite|🆕 Watch something new
🎧 Use headphones|🔊 Use a speaker
🧩 Do a puzzle|💥 Play an action game
👤 Play alone|👥 Play in a team
🏆 Win|😂 Have fun
🙋 Ask for help|🤔 Figure it out alone
📄 Read the instructions|🤷 Just guess
🔧 Fix it|🛒 Buy a new one
🙏 Say sorry first|⏳ Wait for the other
🗣️ Talk about it now|🌅 Talk tomorrow
😜 Tease|🥰 Compliment
🍟 Share food|🙅 Order {P} own
🛏️ Share a blanket|🧣 Have {P} own blanket
🌠 Watch stars|🎆 Watch fireworks
🕯️ Have a fancy dinner|🧺 Have a picnic
👩‍🍳 Cook together|🧹 Clean together
💃 Slow dance|🕺 Crazy dance
😜 Prank someone|🙈 Be pranked
❄️ Have a snowball fight|💦 Have a water fight
🚗 Sing in the car|💬 Talk in the car
⏩ Take the fast road|🌄 Take the pretty road
🎈 Ride a hot air balloon|⛵ Ride a boat
🦆 Fight one giant duck|🐴 Fight ten tiny horses
⏮️ Visit the past|⏭️ Visit the future
🕊️ Fly|👻 Be invisible
🧠 Read minds|🔮 See the future
🗣️ Speak every language|🐾 Talk to animals
🏝️ Own an island|🛩️ Own a jet
🎬 Be a famous actor|🎵 Be a famous singer
😂 Be the funniest|🤓 Be the smartest
🎟️ Win the lottery|💼 Get the dream job
✈️ Travel for free|🍕 Eat for free
📵 Lose the phone for a week|🔇 Lose music for a week
🍬 Give up sugar|🌐 Give up the internet
👶 Meet {P} younger self|👵 Meet {P} older self
⏸️ Pause time|⏪ Rewind time
🌊 Grow old by the sea|⛰️ Grow old in the hills
🏠 Live in a tiny house together|🏰 Live in a big house alone
👨‍👩‍👧 Live near family|🌍 Live far away
🤝 Forgive|😤 Hold a grudge
😌 Be right|😊 Be happy
🧭 Take a risk|🛟 Play it safe
📝 Write a letter|📱 Write a long text
# Which one {are} {S}?
🍼 The baby of us two|🧓 The grown-up of us two
🧐 Asks many questions|😌 Goes with it
📢 The loud one|🤫 The quiet one
😇 The angel|😈 The devil
🧊 Always cold|🔥 Always warm
💪 The strong one|🧠 The clever one
🐻 A hugger|🙋 A waver
🎯 Focused|🦋 Distracted
🌅 Early bird|🦉 Night owl
🧹 Neat|🌪️ Messy
🤫 Shy|🦁 Bold
😌 Calm|🤯 Chaos
🤓 Serious|🤪 Silly
🐢 Patient|⚡ In a hurry
💕 Romantic|🛠️ Practical
😒 Jealous|😎 Chill
🔊 Loud laugh|🤫 Silent laugh
😭 Cries at movies|🧊 Never cries
🧠 Good memory|💭 Good imagination
👂 Good listener|🗣️ Good storyteller
☁️ A dreamer|🔨 A doer
🌈 Hopeful|🧐 Realistic
👯 Many friends|🤝 A few close friends
⏰ Always early|🐌 Always late
📅 A planner|🎲 A last minute person
⚡ Fast eater|🐌 Slow eater
🔋 Always charged|🪫 Always at 5%
📱 Fast replier|👀 Slow replier
🙂 Easy to surprise|🕵️ Always finds out
🧸 A softie|🪨 Tough
❤️ Heart first|🧠 Brain first
🍽️ Eats everything|🙅 Picky eater
🎒 Front bench|😴 Back bench
🗺️ Good with directions|🌀 Always lost
🎨 Creative|🔢 Logical
🗣️ Talks a lot|🤐 Talks a little
😂 Funny on purpose|🙃 Funny by accident
🛌 Hard to wake up|🐦 Up at the first sound
# What {do} {S} choose at home?
❄️ AC|🌀 Fan
🌑 Total darkness|💡 A little light
☁️ Many pillows|🛏️ One pillow
👈 Left side of the bed|👉 Right side of the bed
🤫 Silence|📻 Some noise
🛏️ Make the bed|🙃 Leave it
🌅 Shower in the morning|🌙 Shower at night
🔥 Hot shower|🧊 Cold shower
⏰ An alarm|🌞 Waking up naturally
🛋️ Sofa|🛏️ Bed
🍳 A big kitchen|📺 A big living room
🌳 A garden|🌇 A rooftop
🤍 White walls|🎨 Colourful walls
🏚️ An old house|🏢 A new house
🤫 A quiet street|🎉 A busy street
🍴 A fork|🖐️ Hands
🍨 Dessert first|🍛 Dessert last
🍕 Cold leftovers|♨️ Hot leftovers
🎬 Subtitles on|🙅 Subtitles off
📺 A series|🎥 A film
# In love, what {do} {S} like more?
🍿 Movie dates|☕ Chai dates
🌃 Late night calls|🌅 Early morning calls
📝 Notes in the bag|📱 Messages all day
🧦 Being cosy at home|✨ Dressing up to go out
🫶 Being called cute|🔥 Being called beautiful
🚗 Long drives|🚶 Long walks
👨‍👩‍👧 Meeting the family|👯 Meeting the friends
🎠 Playful fights|🕊️ No fights at all
📷 Photos together|🎥 Videos together
🍲 Being cooked for|👩‍🍳 Cooking for {ME}
🗓️ Remembering dates|💡 Random surprises
🌧️ Rainy days together|☀️ Sunny days together
🎶 Slow songs|💃 Party songs
🤗 A long hug|💋 A forehead kiss
🤝 Holding hands|🫂 Cuddling
🌞 "Good morning" texts|🌙 "Good night" texts
📹 Video calls|📞 Voice calls
🎙️ Voice notes|⌨️ Typing
🍯 Cute nicknames|🏷️ Real names
🎁 One big gift|🧸 Many small gifts
✂️ Homemade gifts|🛍️ Bought gifts
🎉 A surprise|📋 A plan
💬 Deep talks|🤪 Silly talks
👩‍❤️‍👨 Together all day|🥺 Missing each other a bit
💞 The same hobbies|🧩 Different hobbies
👕 Matching outfits|🙅 No matching outfits
🔒 Keeping it private|📸 Posting photos
⚡ Love at first sight|🐢 Falling slowly
💌 Old love letters|🖼️ Old photos
💒 A big wedding|🕯️ A small wedding
📖 Reading old chats|🔮 Planning the future
😳 Saying "I love you" first|👂 Hearing it first
🎶 Our own song|🍽️ Our own food place
`;

const WHO = `
🔥 burn the rice
😴 fall asleep on a call
🗺️ get lost with a map
😭 cry at a cartoon
🍟 steal the last fry
⏰ be late to our wedding
🐱 bring home a stray cat
💸 spend everything in one day
📱 drop a phone in water
🤐 give the silent treatment
🙏 say sorry first
😂 laugh at the wrong moment
🎤 sing in public
🕷️ scream at a spider
🌟 become famous
🔑 lose the keys
🎂 forget a birthday
🏆 win a game show
🍕 order food at midnight
💤 sleep until noon
🧊 say "I'm fine" when it's not fine
📖 read the other's old messages at night
👀 check the other's last seen
💃 start dancing for no reason
🤓 know a random fact
🧳 pack too much
🔌 forget the charger
🍫 hide snacks
😱 get scared by a scary movie
🤣 laugh at their own joke
🧹 clean when stressed
🎁 plan the best surprise
🤫 spoil a surprise
🚗 drive too fast
💬 send 10 messages in a row
🥱 yawn first
🐌 take forever to get ready
🛒 buy something useless
🎮 get angry at a game
🥇 cheat at a board game
🌧️ dance in the rain
🤧 be dramatic when sick
👶 spoil our kids
👮 be the strict parent
🧑‍🍳 cook something amazing
🧂 put in too much salt
📷 take 50 photos of the same thing
🗣️ talk to strangers
😳 blush first
💌 write a love letter
🥺 miss the other first
📞 call at 3 am
😒 get jealous
🙈 trip in front of everyone
🦸 save the day
🧟 survive a zombie attack
🏝️ survive on an island
👻 believe in ghosts
🤥 be bad at lying
🔒 keep a secret forever
📢 tell a secret by mistake
🛌 steal the blanket
🦵 kick while sleeping
😤 stay angry the longest
😇 forgive the fastest
🎬 pick the movie
😴 sleep during the movie
🍿 finish the snacks before the movie starts
🌅 wake up early on a holiday
📚 finish a book in one day
💪 go to the gym for a whole month
🍰 eat dessert before dinner
🥵 try the spiciest food
🐶 adopt five pets
🌍 travel the world
🏠 never want to leave home
🎨 decorate the whole house
🔧 fix a broken thing
💥 break a thing while fixing it
🧾 keep every receipt
💰 become rich
👗 change clothes three times
🪞 look in every mirror
🎧 play the same song all day
🎵 make a playlist for us
😋 finish the other's food
🤝 make friends with the neighbours
🐢 walk slowly in a hurry
📝 make a list for everything
🎲 say "let's just go" with no plan
🧠 remember our first conversation
📅 remember every date
🥹 cry at our wedding
💋 say "I love you" first today
📵 forget to reply for hours
🤳 take a selfie right now
🧸 still sleep with a soft toy
🍜 eat noodles for dinner again
🎉 be the last one at the party
🚪 leave the party first
`;

const lines = (text) => text.trim().split("\n");
/** "🍕 Food" -> { e: "🍕", t: "Food" } */
const option = (s) => {
  const i = s.indexOf(" ");
  return { e: s.slice(0, i), t: s.slice(i + 1) };
};

let heading = "";
export const QUESTIONS = [
  ...lines(ASK).map((l) => {
    const [text, ...opts] = l.split("|");
    return { kind: "ask", text, options: opts.map(option) };
  }),
  ...lines(PICKS).flatMap((l) => {
    if (l.startsWith("# ")) {
      heading = l.slice(2);
      return [];
    }
    return [{ kind: "pick", text: heading, options: l.split("|").map(option) }];
  }),
  ...lines(WHO).map((l) => {
    const { e, t } = option(l);
    return { kind: "who", emoji: e, text: `Who is more likely to ${t}?`, options: [{ who: "me" }, { who: "her" }] };
  }),
];

const PRONOUNS = {
  me: { S: "he", O: "him", P: "his" },
  her: { S: "she", O: "her", P: "her" },
};

/** Fills in the {curly} words for whoever is reading. */
export function say(text, { about, reader }) {
  const mine = about === reader;
  const p = PRONOUNS[about] || PRONOUNS.me;
  const partner = PRONOUNS[about === "me" ? "her" : "me"];
  const words = mine
    ? { S: "you", O: "you", P: "your", do: "do", are: "are", have: "have", were: "were", s: "", es: "", ME: partner.O, MY: partner.P, s2: "s" }
    : { ...p, do: "does", are: "is", have: "has", were: "was", s: "s", es: "es", ME: "you", MY: "your", s2: "" };
  const out = text.replace(/\{(\w+)\}/g, (_, k) => words[k] ?? k);
  const fixed = out.replace(/\b[Hh](im|er) calls at/, () => `${partner.S} calls at`).replace(/\b[Hh](im|er) cooked/, () => `${partner.S} cooked`);
  return fixed.charAt(0).toUpperCase() + fixed.slice(1);
}
