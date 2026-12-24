--!nocheck
-- Made from the phone game (tools/convert.js). Colors are plain numbers.
local D = {}
D.RAR = {C={name="Common",col=13161180,inc=1,w=62},R={name="Rare",col=4892927,inc=6,w=24},E={name="Epic",col=11557631,inc=30,w=9},L={name="Legendary",col=16757818,inc=160,w=3.6},M={name="Mythic",col=16730762,inc=900,w=1.1},A={name="Aura",col=8060912,inc=5000,w=0.25},S={name="Secret",col=16726586,inc=25000,w=0},X={name="ETERNAL",col=16773792,inc=250000,w=0},O={name="OWNER",col=16765471,inc=100000,w=0}}
D.RORDER = {"C","R","E","L","M","A","S","X"}
D.ING = {
	["lettuce"]={n="Lettuce",z=0,s="ruffle",c=5949498},
	["tomato"]={n="Tomato",z=0,s="disc",c=15216682},
	["cheese"]={n="Cheese",z=0,s="square",c=16761375},
	["onion"]={n="Onion",z=0,s="ring",c=15786224},
	["pickle"]={n="Pickle",z=0,s="disc",c=6986282},
	["egg"]={n="Egg",z=0,s="egg",c=16777215},
	["mushroom"]={n="Mushroom",z=0,s="mush",c=13148288},
	["chicken"]={n="Chicken",z=0,s="nug",c=14192682},
	["pancake"]={n="Pancake",z=0,s="disc",c=15249504},
	["patty"]={n="Patty",z=0,s="disc",c=5910042},
	["bacon"]={n="Bacon",z=1,s="strip",c=13126202},
	["sauce"]={n="Sauce",z=1,s="drop",c=14162458},
	["web"]={n="Web Silk",z=1,s="star",c=16777215},
	["bolt"]={n="Robot Bolt",z=1,s="cube",c=10135736},
	["sausage"]={n="Sausage",z=1,s="nug",c=11554874},
	["noodle"]={n="Noodles",z=1,s="ring",c=15782000},
	["donut"]={n="Donut",z=1,s="ring",c=16747208},
	["pizza"]={n="Pizza Slice",z=1,s="tri",c=16756784},
	["fish"]={n="Fish",z=2,s="nug",c=15779984},
	["seaweed"]={n="Seaweed",z=2,s="strip",c=1727034},
	["ink"]={n="Kraken Ink",z=2,s="drop",c=2759242},
	["slime"]={n="Slime",z=2,s="drop",c=8060746},
	["pepper"]={n="Lava Pepper",z=3,s="nug",c=16726554},
	["ember"]={n="Fire Ember",z=3,s="crystal",c=16742938},
	["scale"]={n="Dragon Scale",z=3,s="tri",c=2797658},
	["feather"]={n="Phoenix Feather",z=3,s="strip",c=16752666},
	["ice"]={n="Ice Cube",z=4,s="cube",c=12579071},
	["flake"]={n="Snowflake",z=4,s="star",c=16777215},
	["cream"]={n="Ice Cream",z=4,s="egg",c=16761056},
	["cloud"]={n="Storm Cloud",z=4,s="egg",c=6974090},
	["star"]={n="Star Dust",z=5,s="star",c=16769595},
	["moon"]={n="Moon Rock",z=5,s="egg",c=12105928},
	["infinity"]={n="Infinity Crystal",z=5,s="crystal",c=6988031},
	["void"]={n="Void Shard",z=5,s="crystal",c=3807834},
	["glitch"]={n="Glitch Cube",z=6,s="cube",c=16726768},
	["rainbow"]={n="Rainbow Drop",z=6,s="drop",c=16739056},
	["cursed"]={n="Cursed Finger",z=6,s="nug",c=9054778},
	["gear"]={n="Time Gear",z=6,s="ring",c=14200906},
	["gold"]={n="Gold Leaf",z=3,s="square",c=16765471},
	["diamond"]={n="Diamond",z=4,s="crystal",c=9105663},
	["core"]={n="ETERNAL CORE",z=6,s="crystal",c=16773792,eclipse=1},
	["ginger"]={n="Gingerbread",z=0,s="ginger",c=12087354,ev="xmas2026"},
	["candycane"]={n="Candy Cane",z=0,s="cane",c=16722490,ev="xmas2026"},
	["snowball"]={n="Snowball",z=0,s="egg",c=16777215,ev="xmas2026"},
	["cocoa"]={n="Hot Cocoa",z=0,s="drop",c=6961690,ev="xmas2026"},
	["ornament"]={n="Ornament",z=0,s="orn",c=14689855,ev="xmas2026"}
}
D.ZONES = {
	{n="Farm",price=0,ground=7000138,ground2=6209602,sky=9427199,props="farm"},
	{n="City",price=1500,ground=9079446,ground2=8026758,sky=10143999,props="city"},
	{n="Beach",price=40000,ground=15915162,ground2=15256712,sky=8050943,props="beach"},
	{n="Volcano",price=400000,ground=4860458,ground2=3809312,sky=16747098,props="volcano"},
	{n="Snow Mountain",price=4000000,ground=15660799,ground2=14478072,sky=12640511,props="snow"},
	{n="Space",price=40000000,ground=3816026,ground2=3158094,sky=657440,props="space"},
	{n="Glitch World",price=400000000,ground=2755130,ground2=1706538,sky=1703984,props="glitch",rebirth=1}
}
D.MUTS = {
	{id="wet",n="Wet",x=1.5,col=6998271,w="rain"},
	{id="frozen",n="Frozen",x=2,col=12580607,w="snow"},
	{id="fire",n="On Fire",x=2,col=16742938,w="heat"},
	{id="electric",n="Electric",x=3,col=16769595,w="storm"},
	{id="gold",n="Gold",x=4,col=16762911,w="goldrush"},
	{id="diamond",n="Diamond",x=6,col=9105663,w="hail"},
	{id="galaxy",n="Galaxy",x=8,col=11561727,w="meteor"},
	{id="glitch",n="Glitch",x=10,col=16726768,w="glitchstorm"},
	{id="rainbow",n="Rainbow",x=15,col=16739056,w="rainbow"},
	{id="frosted",n="Frosted",x=5,col=14219007,ev="xmas2026"}
}
D.WEATHER = {
	{id="rain",n="RAIN",mut="wet",w=30},
	{id="snow",n="SNOW",mut="frozen",w=22},
	{id="heat",n="HEAT WAVE",mut="fire",w=20},
	{id="storm",n="THUNDERSTORM",mut="electric",w=14},
	{id="goldrush",n="GOLD RUSH",mut="gold",w=7},
	{id="hail",n="DIAMOND HAIL",mut="diamond",w=4},
	{id="meteor",n="METEOR SHOWER",mut="galaxy",w=2},
	{id="glitchstorm",n="GLITCH STORM",mut="glitch",w=1},
	{id="rainbow",n="RAINBOW",mut="rainbow",w=0.4}
}
D.POTS = {
	{id="rusty",n="Rusty Pot",price=0,base=0,col=8018506,info="Cannot give mutations"},
	{id="steel",n="Steel Pot",price=2500,base=0.08,col=12109008,info="8% random mutation"},
	{id="goldp",n="Gold Pot",price=80000,base=0.08,tag="gold",col=16762911,info="Mutation: GOLD (25%)"},
	{id="diap",n="Diamond Pot",price=2000000,base=0.1,tag="diamond",col=9105663,info="Mutation: DIAMOND (25%)"},
	{id="rainp",n="Rainbow Pot",price=80000000,base=0.12,tag="rainbow",col=16739056,info="Mutation: RAINBOW (20%), the best"}
}
D.DICE = {
	{id="basic",n="Wood Dice",price=0,cd=8,boost=1,col=15914664},
	{id="silver",n="Silver Dice",price=400,cd=3,boost=2.2,col=14213868},
	{id="golddice",n="Gold Dice",price=12000,cd=3,boost=5,col=16762911},
	{id="diadice",n="Diamond Dice",price=350000,cd=3,boost=12,col=9105663},
	{id="raindice",n="Rainbow Dice",price=9000000,cd=3,boost=30,col=16739056}
}
D.NETS = {
	{id="stick",n="Stick Net",price=0,range=2.4,swing=0.38,slow=0,power=1},
	{id="bignet",n="Big Net",price=1500,range=3,swing=0.38,slow=0,power=1},
	{id="fastnet",n="Fast Net",price=25000,range=3,swing=0.22,slow=0,power=1},
	{id="sticky",n="Sticky Net",price=300000,range=3.3,swing=0.22,slow=0.5,power=1},
	{id="goldnet",n="Golden Net",price=5000000,range=3.5,swing=0.2,slow=0.5,power=2},
	{id="vacuum",n="Vacuum Net",price=100000000,range=4.6,swing=0.18,slow=0.6,power=3}
}
D.UPGS = {
	{id="shelf",n="Shelf Spot",base=800,gr=2.1,max=10},
	{id="bag",n="Bigger Bag",base=300,gr=1.9,max=12},
	{id="boots",n="Run Boots",base=500,gr=2.2,max=8},
	{id="boil",n="Fast Boil",base=1000,gr=2.4,max=8}
}
D.B = {
	{id="classic",n="Classic Burger",r="C",ing={"patty","lettuce","tomato"},look={lay="PLT"}},
	{id="cheese",n="Cheeseburger",r="C",ing={"patty","cheese","lettuce"},look={lay="PCL"}},
	{id="double",n="Double Burger",r="C",ing={"patty","cheese","onion"},look={lay="PCPC"}},
	{id="triple",n="Triple Stack",r="C",ing={"patty","cheese","pickle"},look={lay="PCPCPC"}},
	{id="bacon",n="Bacon Burger",r="C",ing={"patty","bacon","cheese"},look={lay="PCBB"}},
	{id="chicken",n="Chicken Burger",r="C",ing={"chicken","lettuce","tomato"},look={lay="HLT",bun=15775856}},
	{id="veggie",n="Veggie Burger",r="C",ing={"lettuce","tomato","onion"},look={lay="VLTO",bun=13146714,seeds=0}},
	{id="mush",n="Mushroom Swiss",r="C",ing={"mushroom","cheese","patty"},look={lay="PCM",cheese=16773824}},
	{id="breakfast",n="Breakfast Burger",r="C",ing={"egg","bacon","patty"},look={lay="PBE"}},
	{id="onionring",n="Onion Ring Burger",r="C",ing={"onion","patty","sauce"},look={lay="PSOO",d={"rings"}}},
	{id="tiny",n="Tiny Burger",r="C",ing={"patty","cheese","tomato"},look={lay="PCT",scale=0.62}},
	{id="upside",n="Upside Down Burger",r="C",ing={"patty","lettuce","tomato"},look={lay="TLP",flip=1}},
	{id="pickleburger",n="Pickle Burger",r="C",ing={"pickle","patty","onion"},look={lay="PKOK"}},
	{id="bbq",n="BBQ Tower",r="R",ing={"patty","sauce","onion"},look={lay="PSOPSO",sauce=6957584,d={"drip"}}},
	{id="picklemonster",n="Pickle Monster",r="R",ing={"pickle","pickle","patty"},look={lay="PKKP",bun=9089098,d={"pickles"}}},
	{id="mac",n="Mac n Cheese Burger",r="R",ing={"noodle","cheese","patty"},look={lay="PNC",d={"drip"},sauce=16761375}},
	{id="hotdog",n="Hot Dog Burger",r="R",ing={"sausage","sauce","patty"},look={lay="PCS",d={"hotdog"}}},
	{id="pizzab",n="Pizza Burger",r="R",ing={"pizza","cheese","tomato"},look={lay="PZC",bun=16756784,d={"pepperoni"}}},
	{id="spaghetti",n="Spaghetti Burger",r="R",ing={"noodle","tomato","patty"},look={lay="PSN",sauce=13116954,d={"meatball"}}},
	{id="donutb",n="Donut Burger",r="R",ing={"donut","patty","cheese"},look={lay="PC",shape="donut",bun=16747208,d={"sprinkles"}}},
	{id="pancakeb",n="Pancake Burger",r="R",ing={"pancake","egg","bacon"},look={lay="BEB",shape="pancake",d={"syrup"}}},
	{id="taco",n="Taco Burger",r="R",ing={"pizza","lettuce","cheese"},look={lay="PLC",bun=15777872,d={"tacoshell"}}},
	{id="cookie",n="Cookie Burger",r="R",ing={"donut","cream","cheese"},look={lay="CW",shape="cookie",bun=11565626}},
	{id="candy",n="Candy Burger",r="R",ing={"donut","sauce","cheese"},look={lay="PS",bun=16738992,sauce=16726666,d={"lollipop","sprinkles"}}},
	{id="fishb",n="Fish Burger",r="R",ing={"fish","lettuce","cheese"},look={lay="FLC",bun=15779984}},
	{id="sushi",n="Sushi Burger",r="R",ing={"fish","seaweed","egg"},look={lay="FE",shape="rice",bun=16448250,d={"nori"}}},
	{id="ocean",n="Ocean Burger",r="R",ing={"fish","seaweed","slime"},look={lay="FL",bun=4894944,d={"shell","bubbles"}}},
	{id="spicy",n="Spicy Lava Burger",r="R",ing={"pepper","patty","cheese"},look={lay="PCS",sauce=16726554,bun=14176298,d={"peppers","drip"}}},
	{id="icecube",n="Ice Cube Burger",r="R",ing={"ice","patty","cheese"},look={lay="PC",bun=12577023,d={"icecubes"}}},
	{id="jungle",n="Jungle Burger",r="R",ing={"lettuce","seaweed","patty"},look={lay="PLL",bun=8040522,d={"leaves"}}},
	{id="desert",n="Desert Burger",r="R",ing={"fish","pepper","patty"},look={lay="PST",bun=15253616,d={"cactus"}}},
	{id="spider",n="Spider-Man Burger",r="E",ing={"web","patty","sauce"},look={lay="PSP",bun=14162474,botbun=2771672,d={"web"}}},
	{id="ninja",n="Ninja Burger",r="E",ing={"seaweed","patty","sauce"},look={lay="PSP",bun=2763312,seeds=0,d={"ninjaband","stars4"}}},
	{id="pirate",n="Pirate Burger",r="E",ing={"fish","ink","patty"},look={lay="PFP",d={"piratehat"}}},
	{id="robot",n="Robot Burger",r="E",ing={"bolt","bolt","patty"},look={lay="PCP",bun=10135736,seeds=0,metal=1,d={"bolts","antenna"}}},
	{id="zombie",n="Zombie Burger",r="E",ing={"slime","patty","pickle"},look={lay="PKP",bun=8036442,seeds=0,d={"stitches","arm"}}},
	{id="ghost",n="Ghost Burger",r="E",ing={"cloud","cheese","patty"},look={lay="PC",bun=16053503,ghost=1,d={"ghosttail"}}},
	{id="slimeb",n="Slime Burger",r="E",ing={"slime","slime","patty"},look={lay="PS",bun=7012170,sauce=5963578,d={"drip","drip2"}}},
	{id="snowman",n="Snowman Burger",r="E",ing={"flake","ice","cream"},look={lay="CW",bun=16777215,seeds=0,d={"snowman"}}},
	{id="volcanob",n="Volcano Burger",r="E",ing={"ember","pepper","patty"},look={lay="PSP",bun=5909018,sauce=16730650,d={"crater","smoke"}}},
	{id="dino",n="Dino Burger",r="E",ing={"scale","egg","patty"},look={lay="PEP",bun=5943370,d={"dinospikes"}}},
	{id="icecream",n="Ice Cream Burger",r="E",ing={"cream","cream","donut"},look={lay="WW",bun=15777920,shape="cone",d={"cherry"}}},
	{id="pixelb",n="Pixel Burger",r="E",ing={"glitch","bolt","patty"},look={lay="PCL",blocky=1}},
	{id="glitchb",n="Glitch Burger",r="L",ing={"glitch","glitch","patty"},look={lay="PCL",bun=2755130,glitch=1,d={"glitchcubes"}}},
	{id="galaxyb",n="Galaxy Burger",r="L",ing={"star","moon","patty"},look={lay="PCP",bun="galaxy",d={"orbitstars"}}},
	{id="thunder",n="Thunder Burger",r="L",ing={"cloud","ember","patty"},look={lay="PCP",bun=3816042,d={"bolts3","cloud"}}},
	{id="phoenix",n="Phoenix Burger",r="L",ing={"feather","ember","patty"},look={lay="PSP",bun=16747034,sauce=16730650,d={"firewings","flames"}}},
	{id="kraken",n="Kraken Burger",r="L",ing={"ink","fish","seaweed"},look={lay="PFP",bun=6961802,d={"tentacles"}}},
	{id="samurai",n="Samurai Burger",r="L",ing={"bolt","seaweed","patty"},look={lay="PLP",bun=15261904,d={"sword","topknot"}}},
	{id="vampire",n="Vampire Burger",r="L",ing={"sauce","ink","patty"},look={lay="PSP",bun=3803674,sauce=9046554,d={"cape","fangs"}}},
	{id="dragon",n="Dragon Burger",r="L",ing={"scale","ember","pepper"},look={lay="PSP",bun=2787914,d={"dragonwings","dinospikes","flames"}}},
	{id="tornado",n="Tornado Burger",r="L",ing={"cloud","cloud","patty"},look={lay="PLP",bun=13160672,d={"tornado"}}},
	{id="moonb",n="Moon Burger",r="L",ing={"moon","moon","cheese"},look={lay="PC",bun=13158616,seeds=0,d={"craters"}}},
	{id="sunb",n="Sun Burger",r="L",ing={"ember","star","cheese"},look={lay="PCP",bun=16757818,d={"sunrays"}}},
	{id="goldking",n="Golden King Burger",r="L",ing={"gold","gold","patty"},look={lay="PCP",bun="gold",d={"crown"}}},
	{id="errorb",n="Error Burger",r="L",ing={"glitch","bolt","void"},look={lay="PCP",bun=14165530,glitch=1,d={"errorx"}}},
	{id="phantom",n="Vampire Bat Burger",r="L",ing={"ink","cloud","patty"},look={lay="PSP",bun=2759226,d={"batwings"}}},
	{id="blackhole",n="Black Hole Burger",r="M",ing={"void","void","star"},look={lay="PCP",bun=657938,d={"blackhole"}}},
	{id="alien",n="Alien Burger",r="M",ing={"slime","moon","star"},look={lay="PSP",bun=8060778,sauce=3866506,d={"antennae","ufo"}}},
	{id="golem",n="Crystal Golem Burger",r="M",ing={"diamond","ice","moon"},look={lay="PCP",bun=9099504,d={"crystals"}}},
	{id="stormking",n="Storm King Burger",r="M",ing={"cloud","cloud","gold"},look={lay="PCP",bun=4868730,d={"crown","cloud","bolts3"}}},
	{id="voidb",n="Void Burger",r="M",ing={"void","void","ink"},look={lay="PSP",bun=1706538,sauce=8006399,d={"voidedge"}}},
	{id="timewarp",n="Time Warp Burger",r="M",ing={"gear","gear","star"},look={lay="PCP",bun=14200944,d={"clock"}}},
	{id="diacrown",n="Diamond Crown Burger",r="M",ing={"diamond","diamond","gold"},look={lay="PCP",bun="diamond",d={"diacrown"}}},
	{id="raindream",n="Rainbow Dream Burger",r="M",ing={"rainbow","cream","star"},look={lay="PCLT",bun="rainbow",d={"cloudpuffs"}}},
	{id="giant",n="Giant Mega Burger",r="M",ing={"patty","patty","gold"},look={lay="PCPCLTPC",scale=1.45}},
	{id="burgerburger",n="Burger Burger",r="M",ing={"patty","gold","star"},look={lay="P",d={"minis"}}},
	{id="gojo",n="Gojo Burger",r="A",ing={"infinity","infinity","star"},look={lay="PCP",bun=16185599,seeds=0,d={"gojohair","blindfold"},aura={5933823,11561727,16777215},e=1}},
	{id="cursed",n="Cursed King Burger",r="A",ing={"cursed","cursed","void"},look={lay="PSP",bun=15915208,sauce=9046554,seeds=0,d={"cursemarks","pinkhair"},aura={16722490,3803658,16738922},e=1}},
	{id="lightning",n="Lightning Aura Burger",r="A",ing={"cloud","ember","star"},look={lay="PCP",bun=16769626,d={"bolts3"},aura={16769595,16777215,6992127},e=1}},
	{id="shadow",n="Shadow Aura Burger",r="A",ing={"void","ink","cloud"},look={lay="PSP",bun=1710626,sauce=5909130,seeds=0,d={"smoke"},aura={3807834,8010495,1052696},e=1}},
	{id="rainaura",n="Rainbow Aura Burger",r="A",ing={"rainbow","rainbow","star"},look={lay="PCLT",bun="rainbow",d={"sparkles"},aura="rainbow",e=1}},
	{id="demonslayer",n="Demon Slayer Burger",r="A",ing={"ember","ink","seaweed"},look={lay="PSP",bun=2779738,d={"katana","checker"},aura={16734746,3836671,16777215}}},
	{id="celestial",n="Celestial Burger",r="A",ing={"star","moon","infinity"},look={lay="PCP",bun="galaxy",d={"planets"},aura={16773808,9089279,16777215}}},
	{id="domain",n="Domain Expansion Burger",r="S",ing={},look={lay="PSPCP",bun=1710650,d={"gojohair","blindfold","orbitstars"},aura={3824383,16722490,16777215},secret={"gojo","cursed"}}},
	{id="glitchspider",n="Glitch Spider Burger",r="S",ing={},look={lay="PSP",bun=14162474,botbun=2771672,glitch=1,d={"web","glitchcubes"},secret={"glitchb","spider"}}},
	{id="royalplain",n="Royal Plain Burger",r="S",ing={},look={lay="PLT",bun="gold",d={"diacrown"},secret={"classic","diacrown"}}},
	{id="kingdragon",n="Dragon Emperor Burger",r="S",ing={},look={lay="PSPSP",bun=9050650,d={"dragonwings","crown","flames"},aura={16726554,16762911,16777215},secret={"dragon","goldking"}}},
	{id="eternal",n="ETERNAL STACK",r="X",ing={"core"},look={eternal=1}},
	{id="ownerb",n="OWNER Burger",r="O",ing={},look={lay="PCPCP",bun="gold",seeds=0,d={"diacrown","sparkles"},aura="rainbow",owner=1}},
	{id="gingerb",n="Gingerbread Burger",r="R",ing={"ginger","ginger","patty"},look={lay="PCP",bun=11561006,seeds=0,d={"gingerman","icing"},ev="xmas2026"}},
	{id="candyb",n="Candy Cane Burger",r="E",ing={"candycane","candycane","patty"},look={lay="PSP",bun="candy",sauce=16722490,seeds=0,d={"canes"},ev="xmas2026"}},
	{id="frostyb",n="Frosty Snowman Burger",r="E",ing={"snowball","snowball","cocoa"},look={lay="PCW",bun=16054527,seeds=0,d={"snowman","scarf"},ev="xmas2026"}},
	{id="xtreeb",n="Christmas Tree Burger",r="L",ing={"ornament","ornament","ginger"},look={lay="PLPL",bun=2787914,seeds=0,d={"xmastree"},ev="xmas2026"}},
	{id="santab",n="Santa Burger",r="M",ing={"ornament","candycane","snowball"},look={lay="PCPC",bun=14159898,seeds=0,d={"santahat","beard"},ev="xmas2026"}}
}
D.BASE_COLS = {
	{id="wood",n="Wood",deck=14195290,aw=14689855,price=0},
	{id="mint",n="Mint",deck=12576976,aw=2797706,price=2000},
	{id="night",n="Night",deck=3816026,aw=8010495,price=8000},
	{id="candy",n="Candy",deck=16761056,aw=16730778,price=15000},
	{id="lava",n="Lava",deck=4860458,aw=16734746,price=60000},
	{id="gold",n="Gold",deck=16767082,aw=13144080,price=500000},
	{id="snowy",n="Snowy",deck=15660799,aw=14159898,price=0,ev="xmas2026"}
}
D.DECOR = {
	{id="flowers",n="Flower Pots",price=500},
	{id="lamp",n="Street Lamp",price=2500},
	{id="flag",n="Flag",price=6000},
	{id="gnome",n="Burger Gnome",price=12000},
	{id="fountain",n="Fountain",price=60000},
	{id="neon",n="Neon Sign",price=250000},
	{id="statue",n="Gold Statue",price=5000000},
	{id="xtree",n="Christmas Tree",price=0,ev="xmas2026"}
}
D.COS = {hat={{id="none",n="No Hat",price=0},{id="cap",n="Cap",price=0},{id="beanie",n="Beanie",price=0},{id="headband",n="Headband",price=0},{id="bunhat",n="Bun Hat",price=2000},{id="picklehat",n="Pickle Hat",price=3000},{id="cheesehat",n="Cheese Wedge",price=5000},{id="sodahat",n="Soda Cup",price=6000},{id="frieshat",n="Fries Box",price=8000},{id="burgerhat",n="Burger Hat",price=10000},{id="chef",n="Chef Hat",price=12000},{id="bunny",n="Bunny Ears",price=12000},{id="ducky",n="Rubber Duck",price=15000},{id="propeller",n="Propeller Cap",price=20000},{id="tophat",n="Top Hat",price=25000},{id="pirate",n="Pirate Hat",price=30000},{id="devil",n="Devil Horns",price=40000},{id="crown",n="Crown",price=50000},{id="halo",n="Halo",price=75000},{id="astro",n="Space Helmet",price=150000},{id="goldburger",n="Golden Burger Crown",price=500000},{id="santa",n="Santa Hat",price=0,ev="xmas2026"}},face={{id="none",n="Nothing",price=0},{id="shades",n="Sunglasses",price=3000},{id="clown",n="Clown Nose",price=4000},{id="stache",n="Mustache",price=5000},{id="cool",n="Cool Shades",price=8000},{id="ketchup",n="Ketchup Paint",price=10000},{id="monocle",n="Monocle",price=20000},{id="beard",n="Santa Beard",price=0,ev="xmas2026"}},back={{id="none",n="Nothing",price=0},{id="spatula",n="Spatula",price=4000},{id="bag",n="Burger Backpack",price=6000},{id="cape",n="Red Cape",price=15000},{id="goldcape",n="Gold Cape",price=45000},{id="wings",n="Angel Wings",price=60000},{id="dragonw",n="Dragon Wings",price=120000},{id="candycane",n="Candy Cane",price=0,ev="xmas2026"}}}
D.DAILY = {
	{k=5,n="COINS"},
	{k=10,n="COINS"},
	{crate="basic",n="BURGER CRATE"},
	{k=20,n="COINS"},
	{crate="gold",n="GOLDEN CRATE"},
	{k=40,n="COINS"},
	{crate="galaxy",n="GALAXY CRATE",pet=1}
}
D.QUESTS = {
	{id="catch",n="Catch {n} ingredients",ns={15,30,60},k=6},
	{id="cook",n="Cook {n} burgers",ns={2,4,8},k=8},
	{id="roll",n="Roll the dice {n} times",ns={3,6,10},k=5},
	{id="sell",n="Sell {n} burgers",ns={1,3,5},k=5},
	{id="emote",n="Do {n} emotes",ns={3,6,10},k=3},
	{id="play",n="Play for {n} minutes",ns={10,20,40},k=6,min=1},
	{id="luck",n="Try your LUCK {n} times",ns={2,4,8},k=5},
	{id="duel",n="Win {n} duel",ns={1,1,2},k=12}
}
D.PETS = {
	{id="none",n="No Pet",price=0},
	{id="pup",n="Classic Pup",burger="classic",price=25000},
	{id="cheese",n="Cheesy",burger="cheese",price=120000},
	{id="bacon",n="Bacon Bro",burger="bacon",price=600000},
	{id="ginger",n="Ginger Bud",burger="gingerb",price=0,ev="xmas2026"},
	{id="santa",n="Lil Santa",burger="santab",price=2500000,ev="xmas2026"},
	{id="galaxy",n="Cosmo",burger="classic",mut="galaxy",price=12000000},
	{id="gold",n="Goldie",burger="classic",mut="gold",price=5000000}
}
D.CRATES = {
	{id="basic",n="BURGER CRATE",col=16751162,k=3,w={C=55,R=30,E=11,L=3.5,M=0.5},mut=0},
	{id="gold",n="GOLDEN CRATE",col=16765471,k=15,w={R=40,E=35,L=18,M=6,A=1},mut=0.15},
	{id="galaxy",n="GALAXY CRATE",col=11561727,k=80,w={E=30,L=40,M=22,A=8},mut=0.35}
}
D.PARTIES = {
	{id="disco",n="DISCO PARTY",info="Lights flash every color, confetti everywhere"},
	{id="burgerrain",n="BURGER RAIN",info="Burgers fall from the sky. Grab them for coins"},
	{id="moon",n="MOON JUMP",info="Everyone jumps super high"},
	{id="giant",n="GIANT MODE",info="Everyone turns giant"}
}
D.EMOTES = {
	{id="wave",n="Wave",price=0},
	{id="cheer",n="Cheer",price=0},
	{id="default",n="Default Dance",price=2000},
	{id="dance",n="Burger Dance",price=5000},
	{id="floss",n="Floss",price=8000},
	{id="electro",n="Electro Shuffle",price=12000},
	{id="flex",n="Flex",price=15000},
	{id="spin",n="Spin",price=3000},
	{id="takel",n="Take the L",price=50000},
	{id="snowball",n="Snowball",price=0,ev="xmas2026"}
}
D.AFKS = {
	{id="sit",n="Sit Down",price=0},
	{id="sleep",n="Nap",price=4000},
	{id="phone",n="On The Phone",price=9000},
	{id="juggle",n="Burger Juggle",price=25000},
	{id="meditate",n="Float",price=80000}
}
D.RB_PERKS = {
	{id="luck",n="Lucky Hands",info="Dice roll better burgers (x1.6 luck)",cost=1},
	{id="feet",n="Quick Feet",info="Run 15% faster",cost=1},
	{id="start",n="Big Start",info="Start every rebirth with 5,000 coins",cost=1},
	{id="magnet",n="Mutation Magnet",info="+6% mutation chance in every pot that can mutate",cost=2},
	{id="sniff",n="Super Sniffer",info="The arrow points at rare ingredients too, sniff meter reaches twice as far",cost=2},
	{id="keeppot",n="Keep Pot",info="Keep your pots and dice when you rebirth",cost=3}
}
D.EMOJIS = {
	{id="happy",n="Happy",price=0},
	{id="sad",n="Sad",price=0},
	{id="angry",n="Mad",price=0},
	{id="gg",n="GG",price=0},
	{id="thumb",n="Nice",price=0},
	{id="laugh",n="LOL",price=1000},
	{id="zzz",n="Sleepy",price=1500},
	{id="shock",n="Shock",price=2500},
	{id="love",n="Love",price=4000},
	{id="cool",n="Cool",price=8000},
	{id="fire",n="Fire",price=15000},
	{id="clown",n="Clown",price=40000},
	{id="skull",n="Dead",price=75000},
	{id="money",n="Rich",price=150000},
	{id="crown",n="King",price=1000000},
	{id="santa",n="Santa",price=0,ev="xmas2026"},
	{id="tree",n="Tree",price=0,ev="xmas2026"},
	{id="present",n="Present",price=0,ev="xmas2026"},
	{id="flake",n="Snow",price=0,ev="xmas2026"}
}
D.INGO = {"lettuce","tomato","cheese","onion","pickle","egg","mushroom","chicken","pancake","patty","bacon","sauce","web","bolt","sausage","noodle","donut","pizza","fish","seaweed","ink","slime","pepper","ember","scale","feather","ice","flake","cream","cloud","star","moon","infinity","void","glitch","rainbow","cursed","gear","gold","diamond","core","ginger","candycane","snowball","cocoa","ornament"}
D.EVENTS = {
	{id="xmas2026",n="CHRISTMAS 2026",tag="Christmas 2026",start=1796083200,stop=1798329600}
}

D.VERSION = "1.0.0"
D.MAXLV = 5
D.BID, D.MUTX, D.MID, D.RI = {}, {}, {}, {}
for _, b in D.B do D.BID[b.id] = b end
for _, m in D.MUTS do D.MUTX[m.id] = m.x; D.MID[m.id] = m end
for i, r in D.RORDER do D.RI[r] = i - 1 end
D.RI.O = 8
D.SECRETS, D.ETERNAL_NEEDS = {}, {}
for _, b in D.B do
	if b.look.secret then table.insert(D.SECRETS, b) end
	if b.look.e then table.insert(D.ETERNAL_NEEDS, b.id) end
end
function D.find(list, id)
	for i, x in list do if x.id == id then return x, i end end
	return nil
end
return D
