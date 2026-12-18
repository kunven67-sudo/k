// ================= COOK BURGERS: game data =================
const VERSION = '0.3.0';
const PANELS = {}; // every menu screen (filled in by ui.js, net.js, plaza.js, duel.js)
const UPDATES = [
  {v:'0.3.0', date:'2026-12-08', items:[
    'ACCOUNTS: username + password, display name you can change, your save is online. New phone? Sign in and it is all back',
    'INTRO MOVIE: why the ingredients ran away',
    'CUTSCENES: rare burgers rise out of the pot, duel face-off before round 1, win pose / lose slump, party drop',
    'LUCK: burger crates, slot machine and a free lucky wheel every day',
    'DAILY: 7 day reward streak + 3 daily quests (all 3 = free golden crate)',
    'BURGER PETS that follow you and copy your emotes',
    'EMOTE MIRROR: see an emote on YOUR character before you buy it',
    'PHOTO MODE: turn the camera, pick a pose, filters, freeze, save the picture',
    'Emote music, emoji sounds, new emotes, better Take the L, Floss, Default Dance, Electro Shuffle',
    'LOCKER: 22 hats, faces, back items, eye color, AFK styles you can buy',
    'Christmas: Santa hat, candy cane, gingerbread burger + pet, gingerbread slice on the wheel',
    'Pick what the arrow finds + see spawn chances, catching is harder',
    'REPORT A BUG button, bad words blocked in names',
    'Fixed: answering trade / duel / friend requests, duel result screen not showing, runners walking through things, the tutorial finger'
  ]},
  {v:'0.2.0', date:'2026-12-06', items:[
    'BIG LOOKS UPGRADE: real 3D characters with real animations, real grass/wood/stone, soft lighting, glow',
    'No bots anymore. You always start in your own single player world',
    'PLAY ONLINE: server list, trading plaza with everyone\'s tiny bases, TRADE, jetpack',
    'New DUELS: request a duel, private 2 player server, steal their burger from their base! First to 3 points',
    'Mustard bottle in duels (hit = can\'t move for a few seconds)',
    'INDEX: how much every burger and mutation makes, how many exist in the whole game (1 of 1!)',
    'Emojis over your head + emotes (Wave, Cheer, Dance, Flex, Spin, Take the L)',
    'BAG: drop or sell ingredients you don\'t need',
    'Tutorial for new chefs',
    'CHRISTMAS EVENT: snow, lights, Christmas music, 5 limited burgers, FROSTED mutation, Santa hats, presents',
    'New music in the plaza',
  ]},
  {v:'0.1.1', date:'2026-12-04', items:[
    'PLAY button works on every phone now (the keyboard closing made the tap miss)',
    'Usernames can use [ ] - and . now, like [DEV]Chef',
    'Press Enter on the keyboard to start too',
    'No more old Android warning when the app opens',
  ]},
  {v:'0.1.0', date:'2026-12-04', items:[
    'First test build of COOK BURGERS',
    'Your base: pot, dice table and burger shelf',
    '7 zones: Farm, City, Beach, Volcano, Snow Mountain, Space, Glitch World',
    'Jiggly burger runners carrying ingredients, catch them with nets',
    '84 burgers: Common, Rare, Epic, Legendary, Mythic, Aura, Secret and the ETERNAL STACK',
    '9 mutations, weather events and pots with their own mutation',
    'Merge burgers: same + same levels up, some pairs make secret burgers',
    'Duels at the bases: Burger Bat + Freeze against bot players',
    'Character customizing, Burger Book, rebirth, shop',
  ]},
];
const RAR = {
  C:{name:'Common', col:'#c8d2dc', inc:1, w:62},
  R:{name:'Rare', col:'#4aa8ff', inc:6, w:24},
  E:{name:'Epic', col:'#b05aff', inc:30, w:9},
  L:{name:'Legendary', col:'#ffb43a', inc:160, w:3.6},
  M:{name:'Mythic', col:'#ff4a8a', inc:900, w:1.1},
  A:{name:'Aura', col:'#7afff0', inc:5000, w:.25},
  S:{name:'Secret', col:'#ff3a3a', inc:25000, w:0},
  X:{name:'ETERNAL', col:'#fff2a0', inc:250000, w:0},
  O:{name:'OWNER', col:'#ffd21f', inc:100000, w:0},
};
const RORDER = ['C','R','E','L','M','A','S','X'];
// ingredients: shape = how the little icon looks
const ING = {
  lettuce:{n:'Lettuce', z:0, s:'ruffle', c:0x5ac83a}, tomato:{n:'Tomato', z:0, s:'disc', c:0xe8302a}, cheese:{n:'Cheese', z:0, s:'square', c:0xffc21f},
  onion:{n:'Onion', z:0, s:'ring', c:0xf0e0f0}, pickle:{n:'Pickle', z:0, s:'disc', c:0x6a9a2a}, egg:{n:'Egg', z:0, s:'egg', c:0xffffff},
  mushroom:{n:'Mushroom', z:0, s:'mush', c:0xc8a080}, chicken:{n:'Chicken', z:0, s:'nug', c:0xd8902a}, pancake:{n:'Pancake', z:0, s:'disc', c:0xe8b060},
  patty:{n:'Patty', z:0, s:'disc', c:0x5a2e1a}, bacon:{n:'Bacon', z:1, s:'strip', c:0xc84a3a}, sauce:{n:'Sauce', z:1, s:'drop', c:0xd81a1a},
  web:{n:'Web Silk', z:1, s:'star', c:0xffffff}, bolt:{n:'Robot Bolt', z:1, s:'cube', c:0x9aa8b8}, sausage:{n:'Sausage', z:1, s:'nug', c:0xb0503a},
  noodle:{n:'Noodles', z:1, s:'ring', c:0xf0d070}, donut:{n:'Donut', z:1, s:'ring', c:0xff8ac8}, pizza:{n:'Pizza Slice', z:1, s:'tri', c:0xffb030},
  fish:{n:'Fish', z:2, s:'nug', c:0xf0c890}, seaweed:{n:'Seaweed', z:2, s:'strip', c:0x1a5a3a}, ink:{n:'Kraken Ink', z:2, s:'drop', c:0x2a1a4a}, slime:{n:'Slime', z:2, s:'drop', c:0x7aff4a},
  pepper:{n:'Lava Pepper', z:3, s:'nug', c:0xff3a1a}, ember:{n:'Fire Ember', z:3, s:'crystal', c:0xff7a1a}, scale:{n:'Dragon Scale', z:3, s:'tri', c:0x2ab05a}, feather:{n:'Phoenix Feather', z:3, s:'strip', c:0xffa01a},
  ice:{n:'Ice Cube', z:4, s:'cube', c:0xbff0ff}, flake:{n:'Snowflake', z:4, s:'star', c:0xffffff}, cream:{n:'Ice Cream', z:4, s:'egg', c:0xffc0e0}, cloud:{n:'Storm Cloud', z:4, s:'egg', c:0x6a6a8a},
  star:{n:'Star Dust', z:5, s:'star', c:0xffe23b}, moon:{n:'Moon Rock', z:5, s:'egg', c:0xb8b8c8}, infinity:{n:'Infinity Crystal', z:5, s:'crystal', c:0x6aa0ff}, void:{n:'Void Shard', z:5, s:'crystal', c:0x3a1a5a},
  glitch:{n:'Glitch Cube', z:6, s:'cube', c:0xff3af0}, rainbow:{n:'Rainbow Drop', z:6, s:'drop', c:0xff6af0}, cursed:{n:'Cursed Finger', z:6, s:'nug', c:0x8a2a3a}, gear:{n:'Time Gear', z:6, s:'ring', c:0xd8b04a},
  gold:{n:'Gold Leaf', z:3, s:'square', c:0xffd21f}, diamond:{n:'Diamond', z:4, s:'crystal', c:0x8af0ff},
  core:{n:'ETERNAL CORE', z:6, s:'crystal', c:0xfff2a0, eclipse:1},
  // Christmas 2026 (only run around during the event, in every zone)
  ginger:{n:'Gingerbread', z:0, s:'ginger', c:0xb8703a, ev:'xmas2026'}, candycane:{n:'Candy Cane', z:0, s:'cane', c:0xff2a3a, ev:'xmas2026'},
  snowball:{n:'Snowball', z:0, s:'egg', c:0xffffff, ev:'xmas2026'}, cocoa:{n:'Hot Cocoa', z:0, s:'drop', c:0x6a3a1a, ev:'xmas2026'}, ornament:{n:'Ornament', z:0, s:'orn', c:0xe0263f, ev:'xmas2026'},
};
const ZONES = [
  {n:'Farm', price:0, ground:0x6ad04a, ground2:0x5ec042, sky:0x8fd8ff, props:'farm'},
  {n:'City', price:1500, ground:0x8a8a96, ground2:0x7a7a86, sky:0x9ac8ff, props:'city'},
  {n:'Beach', price:40000, ground:0xf2d89a, ground2:0xe8cc88, sky:0x7ad8ff, props:'beach'},
  {n:'Volcano', price:400000, ground:0x4a2a2a, ground2:0x3a2020, sky:0xff8a5a, props:'volcano'},
  {n:'Snow Mountain', price:4e6, ground:0xeef6ff, ground2:0xdceaf8, sky:0xc0e0ff, props:'snow'},
  {n:'Space', price:4e7, ground:0x3a3a5a, ground2:0x30304e, sky:0x0a0820, props:'space'},
  {n:'Glitch World', price:4e8, ground:0x2a0a3a, ground2:0x1a0a2a, sky:0x1a0030, props:'glitch', rebirth:1},
];
// mutations: best = last
const MUTS = [
  {id:'wet', n:'Wet', x:1.5, col:'#6ac8ff', w:'rain'},
  {id:'frozen', n:'Frozen', x:2, col:'#bff6ff', w:'snow'},
  {id:'fire', n:'On Fire', x:2, col:'#ff7a1a', w:'heat'},
  {id:'electric', n:'Electric', x:3, col:'#ffe23b', w:'storm'},
  {id:'gold', n:'Gold', x:4, col:'#ffc81f', w:'goldrush'},
  {id:'diamond', n:'Diamond', x:6, col:'#8af0ff', w:'hail'},
  {id:'galaxy', n:'Galaxy', x:8, col:'#b06aff', w:'meteor'},
  {id:'glitch', n:'Glitch', x:10, col:'#ff3af0', w:'glitchstorm'},
  {id:'rainbow', n:'Rainbow', x:15, col:'#ff6af0', w:'rainbow'},
  {id:'frosted', n:'Frosted', x:5, col:'#d8f6ff', ev:'xmas2026'},
];
const WEATHER = [
  {id:'rain', n:'RAIN', mut:'wet', w:30}, {id:'snow', n:'SNOW', mut:'frozen', w:22}, {id:'heat', n:'HEAT WAVE', mut:'fire', w:20},
  {id:'storm', n:'THUNDERSTORM', mut:'electric', w:14}, {id:'goldrush', n:'GOLD RUSH', mut:'gold', w:7}, {id:'hail', n:'DIAMOND HAIL', mut:'diamond', w:4},
  {id:'meteor', n:'METEOR SHOWER', mut:'galaxy', w:2}, {id:'glitchstorm', n:'GLITCH STORM', mut:'glitch', w:1}, {id:'rainbow', n:'RAINBOW', mut:'rainbow', w:.4},
];
const POTS = [
  {id:'rusty', n:'Rusty Pot', price:0, base:0, tag:null, col:0x7a5a4a, info:'Cannot give mutations'},
  {id:'steel', n:'Steel Pot', price:2500, base:.08, tag:null, col:0xb8c4d0, info:'8% random mutation'},
  {id:'goldp', n:'Gold Pot', price:80000, base:.08, tag:'gold', col:0xffc81f, info:'Mutation: GOLD (25%)'},
  {id:'diap', n:'Diamond Pot', price:2e6, base:.1, tag:'diamond', col:0x8af0ff, info:'Mutation: DIAMOND (25%)'},
  {id:'rainp', n:'Rainbow Pot', price:8e7, base:.12, tag:'rainbow', col:0xff6af0, info:'Mutation: RAINBOW (20%), the best'},
];
const DICE = [
  {id:'basic', n:'Wood Dice', price:0, cd:8, boost:1, col:'#f2d6a8'},
  {id:'silver', n:'Silver Dice', price:400, cd:3, boost:2.2, col:'#d8e2ec'},
  {id:'golddice', n:'Gold Dice', price:12000, cd:3, boost:5, col:'#ffc81f'},
  {id:'diadice', n:'Diamond Dice', price:350000, cd:3, boost:12, col:'#8af0ff'},
  {id:'raindice', n:'Rainbow Dice', price:9e6, cd:3, boost:30, col:'#ff6af0'},
];
const NETS = [
  {id:'stick', n:'Stick Net', price:0, range:2.4, swing:.38, slow:0, power:1},
  {id:'bignet', n:'Big Net', price:1500, range:3.0, swing:.38, slow:0, power:1},
  {id:'fastnet', n:'Fast Net', price:25000, range:3.0, swing:.22, slow:0, power:1},
  {id:'sticky', n:'Sticky Net', price:300000, range:3.3, swing:.22, slow:.5, power:1},
  {id:'goldnet', n:'Golden Net', price:5e6, range:3.5, swing:.2, slow:.5, power:2},
  {id:'vacuum', n:'Vacuum Net', price:1e8, range:4.6, swing:.18, slow:.6, power:3},
];
const UPGS = [
  {id:'shelf', n:'Shelf Spot', base:800, gr:2.1, max:10, info:l=>`${8+l} spots → ${9+l}`},
  {id:'bag', n:'Bigger Bag', base:300, gr:1.9, max:12, info:l=>`Holds ${10+l*3} → ${13+l*3} ingredients`},
  {id:'boots', n:'Run Boots', base:500, gr:2.2, max:8, info:l=>`Speed +${l*8}% → +${(l+1)*8}%`},
  {id:'boil', n:'Fast Boil', base:1000, gr:2.4, max:8, info:l=>`Boil ${(6*Math.pow(.82,l)).toFixed(1)}s → ${(6*Math.pow(.82,l+1)).toFixed(1)}s`},
];
// ---------- burgers ----------
// look keys: bun (hex), top/bot shape, seeds, lay = layer string bottom→top
// P patty, C cheese, L lettuce, T tomato, O onion, K pickles, B bacon, E egg, S sauce, H fried chicken, F fish, M mushroom, V veggie patty, N noodles, Z pizza
// d = decorations list
const B = [];
function bg(id, n, r, ing, look){ B.push({id, n, r, ing, look}); }
// Common
bg('classic','Classic Burger','C',['patty','lettuce','tomato'],{lay:'PLT'});
bg('cheese','Cheeseburger','C',['patty','cheese','lettuce'],{lay:'PCL'});
bg('double','Double Burger','C',['patty','cheese','onion'],{lay:'PCPC'});
bg('triple','Triple Stack','C',['patty','cheese','pickle'],{lay:'PCPCPC'});
bg('bacon','Bacon Burger','C',['patty','bacon','cheese'],{lay:'PCBB'});
bg('chicken','Chicken Burger','C',['chicken','lettuce','tomato'],{lay:'HLT', bun:0xf0b870});
bg('veggie','Veggie Burger','C',['lettuce','tomato','onion'],{lay:'VLTO', bun:0xc89a5a, seeds:0});
bg('mush','Mushroom Swiss','C',['mushroom','cheese','patty'],{lay:'PCM', cheese:0xfff2c0});
bg('breakfast','Breakfast Burger','C',['egg','bacon','patty'],{lay:'PBE'});
bg('onionring','Onion Ring Burger','C',['onion','patty','sauce'],{lay:'PSOO', d:['rings']});
bg('tiny','Tiny Burger','C',['patty','cheese','tomato'],{lay:'PCT', scale:.62});
bg('upside','Upside Down Burger','C',['patty','lettuce','tomato'],{lay:'TLP', flip:1});
bg('pickleburger','Pickle Burger','C',['pickle','patty','onion'],{lay:'PKOK'});
// Rare
bg('bbq','BBQ Tower','R',['patty','sauce','onion'],{lay:'PSOPSO', sauce:0x6a2a10, d:['drip']});
bg('picklemonster','Pickle Monster','R',['pickle','pickle','patty'],{lay:'PKKP', bun:0x8ab04a, d:['pickles']});
bg('mac','Mac n Cheese Burger','R',['noodle','cheese','patty'],{lay:'PNC', d:['drip'], sauce:0xffc21f});
bg('hotdog','Hot Dog Burger','R',['sausage','sauce','patty'],{lay:'PCS', d:['hotdog']});
bg('pizzab','Pizza Burger','R',['pizza','cheese','tomato'],{lay:'PZC', bun:0xffb030, d:['pepperoni']});
bg('spaghetti','Spaghetti Burger','R',['noodle','tomato','patty'],{lay:'PSN', sauce:0xc8261a, d:['meatball']});
bg('donutb','Donut Burger','R',['donut','patty','cheese'],{lay:'PC', shape:'donut', bun:0xff8ac8, d:['sprinkles']});
bg('pancakeb','Pancake Burger','R',['pancake','egg','bacon'],{lay:'BEB', shape:'pancake', d:['syrup']});
bg('taco','Taco Burger','R',['pizza','lettuce','cheese'],{lay:'PLC', bun:0xf0c050, d:['tacoshell']});
bg('cookie','Cookie Burger','R',['donut','cream','cheese'],{lay:'CW', shape:'cookie', bun:0xb07a3a});
bg('candy','Candy Burger','R',['donut','sauce','cheese'],{lay:'PS', bun:0xff6ab0, sauce:0xff3a8a, d:['lollipop','sprinkles']});
bg('fishb','Fish Burger','R',['fish','lettuce','cheese'],{lay:'FLC', bun:0xf0c890});
bg('sushi','Sushi Burger','R',['fish','seaweed','egg'],{lay:'FE', shape:'rice', bun:0xfafafa, d:['nori']});
bg('ocean','Ocean Burger','R',['fish','seaweed','slime'],{lay:'FL', bun:0x4ab0e0, d:['shell','bubbles']});
bg('spicy','Spicy Lava Burger','R',['pepper','patty','cheese'],{lay:'PCS', sauce:0xff3a1a, bun:0xd8502a, d:['peppers','drip']});
bg('icecube','Ice Cube Burger','R',['ice','patty','cheese'],{lay:'PC', bun:0xbfe8ff, d:['icecubes']});
bg('jungle','Jungle Burger','R',['lettuce','seaweed','patty'],{lay:'PLL', bun:0x7ab04a, d:['leaves']});
bg('desert','Desert Burger','R',['fish','pepper','patty'],{lay:'PST', bun:0xe8c070, d:['cactus']});
// Epic
bg('spider','Spider-Man Burger','E',['web','patty','sauce'],{lay:'PSP', bun:0xd81a2a, botbun:0x2a4ad8, d:['web']});
bg('ninja','Ninja Burger','E',['seaweed','patty','sauce'],{lay:'PSP', bun:0x2a2a30, seeds:0, d:['ninjaband','stars4']});
bg('pirate','Pirate Burger','E',['fish','ink','patty'],{lay:'PFP', d:['piratehat']});
bg('robot','Robot Burger','E',['bolt','bolt','patty'],{lay:'PCP', bun:0x9aa8b8, seeds:0, metal:1, d:['bolts','antenna']});
bg('zombie','Zombie Burger','E',['slime','patty','pickle'],{lay:'PKP', bun:0x7aa05a, seeds:0, d:['stitches','arm']});
bg('ghost','Ghost Burger','E',['cloud','cheese','patty'],{lay:'PC', bun:0xf4f4ff, ghost:1, d:['ghosttail']});
bg('slimeb','Slime Burger','E',['slime','slime','patty'],{lay:'PS', bun:0x6aff4a, sauce:0x5aff3a, d:['drip','drip2']});
bg('snowman','Snowman Burger','E',['flake','ice','cream'],{lay:'CW', bun:0xffffff, seeds:0, d:['snowman']});
bg('volcanob','Volcano Burger','E',['ember','pepper','patty'],{lay:'PSP', bun:0x5a2a1a, sauce:0xff4a1a, d:['crater','smoke']});
bg('dino','Dino Burger','E',['scale','egg','patty'],{lay:'PEP', bun:0x5ab04a, d:['dinospikes']});
bg('icecream','Ice Cream Burger','E',['cream','cream','donut'],{lay:'WW', bun:0xf0c080, shape:'cone', d:['cherry']});
bg('pixelb','Pixel Burger','E',['glitch','bolt','patty'],{lay:'PCL', blocky:1});
// Legendary
bg('glitchb','Glitch Burger','L',['glitch','glitch','patty'],{lay:'PCL', bun:0x2a0a3a, glitch:1, d:['glitchcubes']});
bg('galaxyb','Galaxy Burger','L',['star','moon','patty'],{lay:'PCP', bun:'galaxy', d:['orbitstars']});
bg('thunder','Thunder Burger','L',['cloud','ember','patty'],{lay:'PCP', bun:0x3a3a6a, d:['bolts3','cloud']});
bg('phoenix','Phoenix Burger','L',['feather','ember','patty'],{lay:'PSP', bun:0xff8a1a, sauce:0xff4a1a, d:['firewings','flames']});
bg('kraken','Kraken Burger','L',['ink','fish','seaweed'],{lay:'PFP', bun:0x6a3a8a, d:['tentacles']});
bg('samurai','Samurai Burger','L',['bolt','seaweed','patty'],{lay:'PLP', bun:0xe8e0d0, d:['sword','topknot']});
bg('vampire','Vampire Burger','L',['sauce','ink','patty'],{lay:'PSP', bun:0x3a0a1a, sauce:0x8a0a1a, d:['cape','fangs']});
bg('dragon','Dragon Burger','L',['scale','ember','pepper'],{lay:'PSP', bun:0x2a8a4a, d:['dragonwings','dinospikes','flames']});
bg('tornado','Tornado Burger','L',['cloud','cloud','patty'],{lay:'PLP', bun:0xc8d0e0, d:['tornado']});
bg('moonb','Moon Burger','L',['moon','moon','cheese'],{lay:'PC', bun:0xc8c8d8, seeds:0, d:['craters']});
bg('sunb','Sun Burger','L',['ember','star','cheese'],{lay:'PCP', bun:0xffb43a, d:['sunrays']});
bg('goldking','Golden King Burger','L',['gold','gold','patty'],{lay:'PCP', bun:'gold', d:['crown']});
bg('errorb','Error Burger','L',['glitch','bolt','void'],{lay:'PCP', bun:0xd8261a, glitch:1, d:['errorx']});
bg('phantom','Vampire Bat Burger','L',['ink','cloud','patty'],{lay:'PSP', bun:0x2a1a3a, d:['batwings']});
// Mythic
bg('blackhole','Black Hole Burger','M',['void','void','star'],{lay:'PCP', bun:0x0a0a12, d:['blackhole']});
bg('alien','Alien Burger','M',['slime','moon','star'],{lay:'PSP', bun:0x7aff6a, sauce:0x3aff8a, d:['antennae','ufo']});
bg('golem','Crystal Golem Burger','M',['diamond','ice','moon'],{lay:'PCP', bun:0x8ad8f0, d:['crystals']});
bg('stormking','Storm King Burger','M',['cloud','cloud','gold'],{lay:'PCP', bun:0x4a4a7a, d:['crown','cloud','bolts3']});
bg('voidb','Void Burger','M',['void','void','ink'],{lay:'PSP', bun:0x1a0a2a, sauce:0x7a2aff, d:['voidedge']});
bg('timewarp','Time Warp Burger','M',['gear','gear','star'],{lay:'PCP', bun:0xd8b070, d:['clock']});
bg('diacrown','Diamond Crown Burger','M',['diamond','diamond','gold'],{lay:'PCP', bun:'diamond', d:['diacrown']});
bg('raindream','Rainbow Dream Burger','M',['rainbow','cream','star'],{lay:'PCLT', bun:'rainbow', d:['cloudpuffs']});
bg('giant','Giant Mega Burger','M',['patty','patty','gold'],{lay:'PCPCLTPC', scale:1.45});
bg('burgerburger','Burger Burger','M',['patty','gold','star'],{lay:'P', d:['minis']});
// Aura (the 5 needed for the ETERNAL STACK are marked e:1)
bg('gojo','Gojo Burger','A',['infinity','infinity','star'],{lay:'PCP', bun:0xf6f8ff, seeds:0, d:['gojohair','blindfold'], aura:[0x5a8aff,0xb06aff,0xffffff], e:1});
bg('cursed','Cursed King Burger','A',['cursed','cursed','void'],{lay:'PSP', bun:0xf2d8c8, sauce:0x8a0a1a, seeds:0, d:['cursemarks','pinkhair'], aura:[0xff2a3a,0x3a0a0a,0xff6a6a], e:1});
bg('lightning','Lightning Aura Burger','A',['cloud','ember','star'],{lay:'PCP', bun:0xffe25a, d:['bolts3'], aura:[0xffe23b,0xffffff,0x6ab0ff], e:1});
bg('shadow','Shadow Aura Burger','A',['void','ink','cloud'],{lay:'PSP', bun:0x1a1a22, sauce:0x5a2a8a, seeds:0, d:['smoke'], aura:[0x3a1a5a,0x7a3aff,0x101018], e:1});
bg('rainaura','Rainbow Aura Burger','A',['rainbow','rainbow','star'],{lay:'PCLT', bun:'rainbow', d:['sparkles'], aura:'rainbow', e:1});
bg('demonslayer','Demon Slayer Burger','A',['ember','ink','seaweed'],{lay:'PSP', bun:0x2a6a5a, d:['katana','checker'], aura:[0xff5a1a,0x3a8aff,0xffffff]});
bg('celestial','Celestial Burger','A',['star','moon','infinity'],{lay:'PCP', bun:'galaxy', d:['planets'], aura:[0xfff2b0,0x8ab0ff,0xffffff]});
// Secret (merge only)
bg('domain','Domain Expansion Burger','S',[],{lay:'PSPCP', bun:0x1a1a3a, d:['gojohair','blindfold','orbitstars'], aura:[0x3a5aff,0xff2a3a,0xffffff], secret:['gojo','cursed']});
bg('glitchspider','Glitch Spider Burger','S',[],{lay:'PSP', bun:0xd81a2a, botbun:0x2a4ad8, glitch:1, d:['web','glitchcubes'], secret:['glitchb','spider']});
bg('royalplain','Royal Plain Burger','S',[],{lay:'PLT', bun:'gold', d:['diacrown'], secret:['classic','diacrown']});
bg('kingdragon','Dragon Emperor Burger','S',[],{lay:'PSPSP', bun:0x8a1a1a, d:['dragonwings','crown','flames'], aura:[0xff3a1a,0xffc81f,0xffffff], secret:['dragon','goldking']});
// The best
bg('eternal','ETERNAL STACK','X',['core'],{eternal:1});
// only the owner has this one. 1 of 1. Can't be traded, bet, sold or given
bg('ownerb','OWNER Burger','O',[],{lay:'PCPCP', bun:'gold', seeds:0, d:['diacrown','sparkles'], aura:'rainbow', owner:1});
// LIMITED: Christmas 2026 (roll them only during the event; after that they are gone forever)
bg('gingerb','Gingerbread Burger','R',['ginger','ginger','patty'],{lay:'PCP', bun:0xb0682e, seeds:0, d:['gingerman','icing'], ev:'xmas2026'});
bg('candyb','Candy Cane Burger','E',['candycane','candycane','patty'],{lay:'PSP', bun:'candy', sauce:0xff2a3a, seeds:0, d:['canes'], ev:'xmas2026'});
bg('frostyb','Frosty Snowman Burger','E',['snowball','snowball','cocoa'],{lay:'PCW', bun:0xf4f8ff, seeds:0, d:['snowman','scarf'], ev:'xmas2026'});
bg('xtreeb','Christmas Tree Burger','L',['ornament','ornament','ginger'],{lay:'PLPL', bun:0x2a8a4a, seeds:0, d:['xmastree'], ev:'xmas2026'});
bg('santab','Santa Burger','M',['ornament','candycane','snowball'],{lay:'PCPC', bun:0xd8101a, seeds:0, d:['santahat','beard'], ev:'xmas2026'});
const BID = {}; B.forEach(b => BID[b.id] = b);
const SECRETS = B.filter(b => b.look.secret);
const ETERNAL_NEEDS = B.filter(b => b.look.e).map(b => b.id);
// ---------- events (holidays). Every year = NEW limited burgers + a new mutation, old years never come back ----------
const EVENTS = [
  {id:'xmas2026', n:'CHRISTMAS 2026', tag:'Christmas 2026', start:new Date(2026, 11, 1).getTime(), end:new Date(2026, 11, 27).getTime(), col:'#ff4a5a'},
];
function eventOn(id){ const e = EVENTS.find(x => x.id === id), n = Date.now(); return !!e && n >= e.start && n < e.end; }
function activeEvent(){ const n = Date.now(); return EVENTS.find(e => n >= e.start && n < e.end) || null; }
const XMAS = () => eventOn('xmas2026');
// ---------- tiny base looks (your base in the plaza) ----------
const BASE_COLS = [{id:'wood', n:'Wood', deck:0xd89a5a, aw:0xe0263f, price:0}, {id:'mint', n:'Mint', deck:0xbfe8d0, aw:0x2ab08a, price:2000}, {id:'night', n:'Night', deck:0x3a3a5a, aw:0x7a3aff, price:8000}, {id:'candy', n:'Candy', deck:0xffc0e0, aw:0xff4a9a, price:15000},
  {id:'lava', n:'Lava', deck:0x4a2a2a, aw:0xff5a1a, price:60000}, {id:'gold', n:'Gold', deck:0xffd86a, aw:0xc89010, price:500000}, {id:'snowy', n:'Snowy', deck:0xeef6ff, aw:0xd8101a, price:0, ev:'xmas2026'}];
const DECOR = [{id:'flowers', n:'Flower Pots', price:500}, {id:'lamp', n:'Street Lamp', price:2500}, {id:'flag', n:'Flag', price:6000}, {id:'gnome', n:'Burger Gnome', price:12000},
  {id:'fountain', n:'Fountain', price:60000}, {id:'neon', n:'Neon Sign', price:250000}, {id:'statue', n:'Gold Statue', price:5e6}, {id:'xtree', n:'Christmas Tree', price:0, ev:'xmas2026'}];
const JETPACK_PRICE = 25000;
const MAX_ONLINE = 10;
