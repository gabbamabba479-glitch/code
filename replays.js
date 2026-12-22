'use strict';
// The three test modes the replay shows. The code is copied from the game's own files (place/examples).
const REPLAYS = {
 "melt": {
  "title": "Melting Floor",
  "idea": "the floor melts wherever you step",
  "file": "m000_melting_floor.luau",
  "total": 48,
  "code": [
   "ctx:onTouch(tile, function()",
   "  if melting then",
   "    return",
   "  end",
   "  melting = true",
   "  ctx:tween(tile, 0.6, { Color = Color3.fromRGB(255, 120, 60), Transparency = 0.5 })",
   "  ctx:after(0.6, function()",
   "    tile:Destroy()",
   "  end)",
   "end)",
   "",
   "ctx:sign(Vector3.new(0, LAYERS[1] + 14, 0), \"Keep moving! The floor melts where you step.\")"
  ]
 },
 "lava": {
  "title": "Rising Lava",
  "idea": "an obby where the lava keeps rising",
  "file": "m000_rising_lava.luau",
  "total": 79,
  "code": [
   "for i = 1, STEPS do",
   "  ctx:part({",
   "    Name = \"Step\" .. i,",
   "    Size = Vector3.new(7, 1, 7),",
   "    Position = around(i, i * RISE),",
   "    Color = Color3.fromHSV(i / STEPS * 0.8, 0.55, 1),",
   "  })",
   "end",
   "",
   "function Mode.update(ctx, dt)",
   "  lavaY = math.min(lavaY + (top + 6) / LAVA_TIME * dt, top - 1)",
   "  lava.Position = ctx:toWorld(Vector3.new(0, lavaY, 0))",
   "  for _, player in ctx:players() do",
   "    local position = ctx:position(player)",
   "    if position and position.Y < lavaY + 1 then",
   "      ctx:eliminate(player, \"The lava got you!\")",
   "    end",
   "  end",
   "end"
  ]
 },
 "gems": {
  "title": "Gem Grab",
  "idea": "grab as many gems as you can before time runs out",
  "file": "m000_gem_grab.luau",
  "total": 75,
  "code": [
   "local taken = false",
   "ctx:onTouch(gem, function(player)",
   "  if taken then",
   "    return",
   "  end",
   "  taken = true",
   "  gems -= 1",
   "  gem:Destroy()",
   "  ctx:addScore(player, value)",
   "  ctx:message(player, big and \"+3 big gem!\" or \"+1\")",
   "end)",
   "",
   "for _ = 1, 6 do",
   "  spawnGem(ctx, 1)",
   "end",
   "",
   "ctx:every(1.5, function()",
   "  spawnGem(ctx, 1)",
   "end)",
   "",
   "ctx:every(8, function()",
   "  spawnGem(ctx, 3)",
   "end)"
  ]
 }
};
