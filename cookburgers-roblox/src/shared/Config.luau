--!nocheck
-- ============ YOUR SETTINGS ============
-- After you publish: Roblox Creator Dashboard > your game > Monetization.
-- Make each pass / product there, then put its number here. 0 = hidden in the shop until you fill it in.
return {
	Passes = {
		{ key = "money2", id = 0, robux = 399, n = "2x MONEY", info = "Every burger makes double, forever" },
		{ key = "vip", id = 0, robux = 199, n = "VIP CHEF", info = "Gold name, VIP tag, and 1.5x daily coins" },
		{ key = "shelf2", id = 0, robux = 149, n = "+2 SHELF SPOTS", info = "Two more burgers making money" },
		{ key = "boil2", id = 0, robux = 129, n = "TURBO POT", info = "The pot boils twice as fast" },
	},
	Products = {
		{ key = "coins1", id = 0, robux = 49, n = "BAG OF COINS", mins = 30 },
		{ key = "coins2", id = 0, robux = 149, n = "CHEST OF COINS", mins = 180 },
		{ key = "coins3", id = 0, robux = 399, n = "TRUCK OF COINS", mins = 720 },
		{ key = "party", id = 0, robux = 99, n = "SERVER PARTY", party = "disco", info = "Disco party for everybody here" },
	},
	-- Extra people who can open the ADMIN panel: [RobloxUserId] = "admin" or "mod"
	-- (whoever owns the game is always owner)
	Staff = {},
	-- codes people can type in MORE > CODES (one time each). mins = minutes of coins, crate = "basic", "gold" or "galaxy"
	Codes = {
		BURGER = { mins = 20 },
		XMAS26 = { crate = "gold" },
	},
	MaxPlayers = 8,
	SaveName = "CookBurgers_v1",
	-- change this number and put lines in Whatsnew when you update the game
	Whatsnew = {
		{ "Cook Burgers is on Roblox!", { "Catch ingredients, boil burgers, fill your shelf", "7 zones, 85 burgers, 10 mutations", "Trade, duel, burger machine, crates, wheel, pets", "Christmas 2026 burgers until the event ends" } },
	},
}
