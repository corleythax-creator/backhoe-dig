// Corley's Island: the tuning, every number the game feels by (top speeds, turn and arm rates, bucket and bed sizes,
// jump height, grass regrowth, rain, drying, groundwater, mud, digging and cave-ins). The game reads them from TU while it runs, so a change takes
// at once. The owner edits them on the screen editor's Tuning tab (js/gui.js) and publishes them, with the owner key or
// from the claude.ai screen editor, as the live tuning every device loads when the game opens (Supabase,
// supabase/island_tune.sql; only on the Vercel site, as the skin is). It is behaviour, not looks, so there is no phone
// or computer layer: saves sync between devices and must play the same on each.
// A tuning: {v:1, t: when it went live (ms), set:{key: value}} with only the changed values, in the units the code uses
// (metres, seconds, radians); the editor shows them in mph, ft, degrees and yd³.
// Game scripts share one global scope and load in index.html order; see CLAUDE.md. This file needs nothing from the
// others, so the claude.ai screen editor can load it alone.
// [key, group, name, default, unit, lowest, highest, step] (lowest, highest and step in the units shown)
const TUNE=[
  ['exTrack','Excavator','Track speed',2.6,'mph',0.5,15,0.1],['exTurn','Excavator','Track turn rate',0.8,'deg',5,180,1],
  ['exSwing','Excavator','Swing rate',0.85,'deg',5,180,1],['exBoom','Excavator','Boom rate',0.6,'deg',5,180,1],
  ['exStick','Excavator','Stick rate',0.8,'deg',5,180,1],['exBucket','Excavator','Bucket curl rate',1.3,'deg',5,240,1],
  ['exCap','Excavator','Bucket holds',1.0,'yd3',0.2,5,0.05],
  ['exPour','Excavator','How fast the bucket pours',1,'pct',10,500,5],['exSpill','Excavator','Spill from a fast swing with a full bucket',1,'pct',0,500,5],
  // the bucket's angle (D08): teeth leading into the cut dig as deep as they go; dragged flat or back first it only skims
  ['bkAngle','Excavator','How much the bucket\'s angle in the cut matters (0% = it digs the same at any angle)',1,'pct',0,100,5],
  ['bkSkim','Excavator','A bucket dragged flat or back first only skims',0.05,'in',0.5,12,0.5],
  ['bkHeap','Digging','How far over full a digging bucket heaps before the rest spills over its rim',0.25,'pct',0,60,5],
  ['exFillT','Excavator','A good stroke in loam fills the bucket in',3.0,'s',0.3,10,0.1],['exCutV','Excavator','Teeth speed through the ground that fills at the full rate',1.2,'fts',0.5,10,0.25],
  ['exThick','Excavator','Cut thickness that fills at the full rate',0.25,'in',1,24,0.5],['exCutD','Excavator','Deepest bite with the teeth leading',1.6,'ft',0.5,8,0.25],
  // the quick coupler's attachments (coupler.js)
  ['cpReach','Attachments','The coupler picks up an attachment from',0.9,'ft',1,8,0.25],
  ['cpHammer','Attachments','Hammer: how much faster than the bucket it gets through rock and clay',4,'pct',100,1000,10],
  ['cpAuger','Attachments','Auger: how fast it bores (of the bucket\'s dig speed)',0.8,'pct',10,300,5],
  ['cpBore','Attachments','Auger: hole across',0.5,'in',12,36,1],
  ['cpGrip','Attachments','Thumb: biggest block it can grip (each way)',1.25,'ft',1,10,0.5],
  ['trTop','Dump truck','Top speed',8.9,'mph',2,60,0.5],['trRev','Dump truck','Top speed in reverse or bed up',2.7,'mph',1,30,0.5],
  ['trSteer','Dump truck','Steering rate',1.1,'deg',10,240,1],['trGrip','Dump truck','Grip in turns',1,'pct',20,300,5],
  ['trBrake','Dump truck','Braking',1,'pct',10,400,5],['trLoadMass','Dump truck','How much a full load weighs it down',1,'pct',0,300,5],
  ['trBedUp','Dump truck','Bed raise rate',0.4,'deg',2,120,1],['trBedDown','Dump truck','Bed lower rate',0.55,'deg',2,120,1],['trCap','Dump truck','Bed holds',12/1.308,'yd3',2,40,0.5],
  ['mwFwd','Mower','Top speed forward',3.6,'mph',1,25,0.1],['mwRev','Mower','Top speed back',1.8,'mph',0.5,20,0.1],
  ['skSpd','Skid steer','Top speed',3.1,'mph',1,25,0.1],['skTurn','Skid steer','Turn rate',1.7,'deg',10,300,1],
  ['skArm','Skid steer','Arm rate',0.55,'deg',5,180,1],['skCurl','Skid steer','Bucket curl rate',0.9,'deg',5,240,1],
  ['skCap','Skid steer','Bucket holds',0.38,'yd3',0.1,3,0.05],
  ['mnSpd','Mini excavator','Track speed',0.85,'mph',0.5,8,0.1],['mnTurn','Mini excavator','Turn rate',0.7,'deg',5,120,1],
  ['hvDzSpd','Dozer','Top speed',2.4,'mph',1,15,0.1],['hvDzTurn','Dozer','Turn rate',0.6,'deg',5,120,1],['hvDzBlade','Dozer','Blade rate',0.35,'deg',5,90,1],
  ['hvDzCap','Dozer','Blade carries',1.9,'yd3',0.5,8,0.1],['hvRipD','Dozer','Ripper reaches down',0.75,'ft',0.5,3,0.1],
  ['hvLdSpd','Wheel loader','Top speed',5.4,'mph',2,30,0.5],['hvLdLock','Wheel loader','Steering lock',0.7,'deg',10,50,1],
  ['hvLdArm','Wheel loader','Arm rate',0.45,'deg',5,90,1],['hvLdCurl','Wheel loader','Bucket curl rate',0.8,'deg',5,180,1],['hvLdCap','Wheel loader','Bucket holds',1.9,'yd3',0.5,6,0.1],
  ['bhSpd','Backhoe','Top speed',15*0.44704,'mph',2,30,0.5],['bhLock','Backhoe','Steering lock',0.62,'deg',10,50,1],
  ['bhLdArm','Backhoe','Loader arm rate',0.5,'deg',5,90,1],['bhLdCurl','Backhoe','Loader bucket curl rate',0.9,'deg',5,180,1],['bhLdCap','Backhoe','Loader bucket holds',1.0/1.308,'yd3',0.3,4,0.05],
  ['bhSwing','Backhoe','Hoe swing rate',0.7,'deg',5,180,1],['bhBoom','Backhoe','Hoe boom rate',0.6,'deg',5,180,1],['bhStick','Backhoe','Hoe stick rate',0.8,'deg',5,180,1],
  ['bhBucket','Backhoe','Hoe bucket curl rate',1.3,'deg',5,240,1],['bhCap','Backhoe','Hoe bucket holds',0.33/1.308,'yd3',0.1,2,0.05],
  ['bhOutT','Backhoe','Outriggers down or up in',2.2,'s',0.5,10,0.1],['bhSeatT','Backhoe','Seat swivels round in',1.2,'s',0.3,5,0.1],
  // the hoe's dig, dump and hydraulics (backhoe.js)
  ['bhFillT','Backhoe','A good hoe stroke in loam fills the bucket in',2.5,'s',0.3,10,0.1],
  ['bhCutV','Backhoe','Hoe teeth speed through the ground that fills at the full rate',1.0,'fts',0.5,10,0.25],['bhThick','Backhoe','Hoe cut thickness that fills at the full rate',0.2,'in',1,24,0.5],
  ['bhCutD','Backhoe','Deepest hoe bite with the teeth leading',0.5,'ft',0.5,5,0.25],
  ['bhAngle','Backhoe','How much the hoe bucket\'s angle in the cut matters (0% = it digs the same at any angle)',1,'pct',0,100,5],
  ['bhSkim','Backhoe','A hoe bucket dragged flat or heel first only skims',0.04,'in',0.5,12,0.5],
  ['bhSpill','Backhoe','Spill from a heaped hoe bucket swung fast',1,'pct',0,500,5],
  ['bhScatter','Backhoe','How wide a quick dump throws the load',1,'pct',0,300,5],
  ['bhFlow','Backhoe','Pump flow: hoe functions that run at full speed together',2,'pct',100,400,10],
  ['bhLoadSlow','Backhoe','How much a full hoe bucket slows the boom lifting',0.25,'pct',0,80,5],
  ['hvSmSpd','Semi','Top speed',15.6,'mph',5,70,1],['hvSmLock','Semi','Steering lock',0.6,'deg',10,45,1],
  ['pkSpd','Pickup','Top speed',80*0.44704,'mph',5,120,1],['pkRev','Pickup','Top speed in reverse',10*0.44704,'mph',2,30,1],
  ['pkAcc','Pickup','Acceleration (engine pull)',1,'pct',20,400,5],['pkBrake','Pickup','Braking',1,'pct',20,400,5],
  ['pkLock','Pickup','Steering lock',0.6,'deg',10,50,1],['pkGrip','Pickup','Grip in turns (lower slides sooner)',1,'pct',20,400,5],
  // the pickups' beds and the store in town (pickup.js)
  ['bedGrip','Pickup bed','How well loads grip the bed (lower slides sooner)',0.45,'pct',5,150,5],['bedMax','Pickup bed','Most things the bed holds',32,'n',1,40,1],
  ['bedReach','Pickup bed','How far from the bed you can load it',0.9,'ft',1,10,0.5],['mulchW','Pickup bed','A bag of mulch spreads this wide',1.8,'ft',2,20,0.5],
  ['shopRestock','Pickup bed','The store restocks one of each every',180,'min',0.5,60,0.5],
  ['atSpd','Four-wheeler','Top speed',30*0.44704,'mph',5,90,1],['atRev','Four-wheeler','Top speed in reverse',7*0.44704,'mph',2,25,1],
  ['atAcc','Four-wheeler','Acceleration (engine pull)',1,'pct',20,400,5],['atBrake','Four-wheeler','Braking',1,'pct',20,400,5],
  ['atLock','Four-wheeler','Steering lock',0.7,'deg',10,50,1],['atGrip','Four-wheeler','Grip in turns (lower slides sooner)',0.85,'pct',20,400,5],
  // the golf cart and the go-karts (carts.js)
  ['gcSpd','Golf cart','Top speed',14*0.44704,'mph',3,40,1],['gcRev','Golf cart','Top speed in reverse',6*0.44704,'mph',2,20,1],
  ['gcAcc','Golf cart','Acceleration (motor pull)',1,'pct',20,400,5],['gcBrake','Golf cart','Braking',1,'pct',20,400,5],
  ['gcLock','Golf cart','Steering lock',0.6,'deg',10,50,1],['gcGrip','Golf cart','Grip in turns (lower slides sooner)',1,'pct',20,400,5],
  ['gkSpd','Go-kart','Top speed',28*0.44704,'mph',5,80,1],['gkRev','Go-kart','Top speed in reverse',4*0.44704,'mph',2,15,1],
  ['gkAcc','Go-kart','Acceleration (engine pull)',1,'pct',20,400,5],['gkBrake','Go-kart','Braking',1,'pct',20,400,5],
  ['gkLock','Go-kart','Steering lock',0.55,'deg',10,50,1],['gkGrip','Go-kart','Grip in turns (lower slides sooner)',1.3,'pct',20,400,5],
  ['wkRun','On foot','Jog (stick all the way)',2.8,'mph',1,20,0.1],['wkSwim','On foot','Swim',1.1,'mph',0.5,10,0.1],['wkSprint','On foot','Sprint',5.6,'mph',1,40,0.1],
  ['wkJump','On foot','Jump height',6.2*6.2/(2*9.8),'ft',0.5,30,0.1],['wkGrav','On foot','Gravity (how floaty a jump is)',1,'pct',10,300,5],
  ['stepMud','On foot','Footsteps squelch where the ground is wetter than',0.45,'pct',5,100,5],['wkLook','On foot','Camera turn speed with the stick',1,'pct',20,400,5],['wkReachUp','On foot','How high the worker reaches for blocks',2.3,'ft',2,20,0.5],['blkReach','On foot','Farthest block reach (cab view)',80*0.3048,'ft',10,300,5],
  ['ebOn','Engines','Real engines (Engine Bay) drive the pickup, four-wheeler, dirt bike, backhoe and wheel loader: 0% = their own numbers',1,'pct',0,100,100],
  ['bkSpd','Dirt bike','Top speed',13.4,'mph',5,60,0.5],['bkPull','Dirt bike','Engine pull',1,'pct',20,300,5],['bkLock','Dirt bike','Steering lock at a crawl',0.55,'deg',5,60,1],
  ['btSpeed','Boats','Top speed',11,'mph',2,60,0.5],['btTurn','Boats','Turn rate at speed',0.9,'deg',10,180,1],
  ['trimLine','String trimmer','Line out after a bump (longest)',0.15,'in',2,12,0.25],['trimMin','String trimmer','Shortest line that still cuts',0.025,'in',0.25,6,0.25],
  ['trimBump','String trimmer','Line one bump feeds out',0.04,'in',0.25,6,0.25],['trimWear','String trimmer','Line worn away per second of cutting',0.006,'in',0.02,2,0.02],
  ['gunRate','Pistol','Shortest time between shots',0.22,'s',0.05,2,0.01],['gunRange','Pistol','How far a shot carries',90,'ft',30,600,10],
  ['gunFlee','Pistol','How fast people run from shots',4.5,'mph',3,16,0.5],['townPop','Pistol','How many townsfolk live in town when the game starts (each one killed is gone until the next start)',130,'',0,1000,10],['shopPop','Pistol','How many shopfolk (people in the shops and houses) there are when the game starts',65,'',0,500,5],['runKill','Pistol','How fast a machine has to be going to run someone down (slower, they jump clear)',6,'mph',1,30,0.5],['gunWrist','Pistol','Wrist turn holding the pistol',1.4,'deg',-180,180,5],['gunBody','Pistol','How long someone shot stays down before they go (when out of sight)',40,'s',5,600,5],
  ['gunHp','Pistol','How much a townsperson takes before they go down (each one give or take 15%)',100,'',10,1000,5],['gunHeadX','Pistol','A head shot counts this many times a body shot',4,'',1,20,0.5],['copDmg','Pistol','Police: damage a hit does to you (you have 100)',12,'',0,100,1],['copAim','Pistol','Police: how good a shot they are',1,'pct',0,3,0.05],['gunKick','Pistol','How hard a shot kicks the view up',1,'pct',0,3,0.05],['gunShake','Pistol','How much a shot shakes the view',1,'pct',0,3,0.05],
  ['punchDmg','Pistol','Fists: damage a punch (the first knocks them down)',38,'',1,500,1],['punchReach','Pistol','Fists: how far a punch reaches',1.25,'ft',2,10,0.5],['punchRate','Pistol','Fists: shortest time between punches',0.42,'s',0.2,2,0.02],['fistOut','Pistol','Fists: how far in front of your eyes they are held',0.34,'in',8,30,0.5],['fistWide','Pistol','Fists: how far each is held out from the middle of the view',0.1,'in',1,12,0.25],['fistLow','Pistol','Fists: how far below your eyes they are held',0.17,'in',2,16,0.25],['punchHold','Pistol','Fists: how long they stay up without a punch',12,'s',2,120,1],
  ['gunDmgP','Pistol','Pistol: damage a shot',45,'',1,500,1],['gunDmgS','Pistol','Shotgun: damage a pellet (nine a shell)',16,'',1,200,1],['gunDmgR','Pistol','Rifle: damage a shot',130,'',1,1000,5],['gunDmgC','Pistol','Carbine: damage a shot',32,'',1,500,1],
  ['trimSpool','String trimmer','Line on a full spool',25*0.3048,'ft',2,100,1],
  ['lawnCut','Grass','Mower cuts the grass to',0.09,'in',1,24,0.5],['lawnWait','Grass','Wait before cut grass grows',45,'s',0,1200,5],['lawnGrow','Grass','Time to grow back tall',240,'s',10,3600,10],
  ['rainGap','Weather','Dry spell between showers (average)',1800,'min',0.5,120,0.5],['rainLen','Weather','Shower length (average)',75,'min',0.5,60,0.5],
  ['soak','Weather','How fast rain soaks the ground',1,'pct',10,500,5],
  ['rainHard','Weather','How hard it rains',1,'pct',10,300,5],['puddleDrain','Weather','How fast puddles drain',1,'pct',0,1000,10],
  ['rainWind','Weather','Wind in the rain (leans the drops)',2.2,'mph',0,40,0.5],
  ['runoff','Weather','How much rain runs off instead of soaking in',1,'pct',0,300,5],['erode','Weather','How fast running water carries loose dirt',1,'pct',0,500,5],
  ['mudDry','Mud and water','Soaked ground dries in about',1200,'min',1,240,1],
  ['seep','Mud and water','Groundwater seeps in',1,'pct',0,500,5],['pump','Mud and water','Pump drains',1,'pct',10,1000,10],
  ['wtDepth','Mud and water','Water table depth',1.85,'ft',1,40,0.5],
  ['rutDepth','Mud and water','How deep tracks and tires sink',0.23,'in',1,24,0.5],['mudDrag','Mud and water','How much mud slows the machines',1,'pct',0,200,5],
  ['stuck','Mud and water','How easily machines get stuck',1,'pct',0,500,5],
  ['climbSlope','Machines','Steepest ground the machines climb (rise over run; tracks a quarter more)',1.15,'pct',30,250,5],
  ['hillPull','Machines','How hard hills hold the machines back going up (and pull them going down)',0.7,'pct',0,100,5],
  ['crBounce','Machines','How much a machine bounces back off what it hits',0.25,'pct',0,100,5],['crSpin','Machines','How much a hit off the middle turns a machine',1,'pct',0,300,5],
  ['crDamage','Machines','How much hard hits and landings damage a machine',1,'pct',0,300,5],['crTipAt','Machines','How far a machine leans before it tips over (0: never)',1,'pct',0,200,5],['crAtvGrip','Machines','How hard a turn can push the four-wheeler over before it slides instead (0: a turn never tips it)',1,'pct',0,200,5],['crAir','Machines','How easily a machine leaves the ground over a crest',1,'pct',50,300,5],
  ['crDent','Machines','How deep hard hits dent a machine or a car',1,'pct',0,300,5],
  ['crKnockBack','Machines','Knocked-over drums and signs stand back up after',90,'s',5,900,5],
  ['overH','Machines','How tall a thing (log, stump, rock, sandbags) the machines roll over',1,'pct',0,300,5],
  ['rutWet','Mud and water','How wet ground must be before it ruts',0.15,'pct',0,100,5],['rutRate','Mud and water','How fast ruts cut in',1,'pct',10,500,5],
  ['rutBerm','Mud and water','How high mud piles up beside the ruts',0.2,'in',0,24,0.5],
  ['soilTop','Digging','Dig speed in topsoil (of full speed)',0.7,'pct',5,100,1],['soilClay','Digging','Dig speed in clay',0.45,'pct',5,100,1],
  ['soilSand','Digging','Dig speed in sand',0.85,'pct',5,100,1],['soilRock','Digging','Dig speed in rock',0.12,'pct',2,100,1],
  ['fluff','Digging','How much dug dirt fluffs up (100% = about a quarter)',1,'pct',0,400,5],
  ['slopeDamp','Digging','How much steeper damp sand and soil stand',1,'pct',0,300,5],['slopeWet','Digging','How much soaked soil slumps (0% = holds like dry)',1,'pct',0,200,5],
  ['slopeSlide','Digging','How far a face slides back under its angle when it lets go',0.1,'pct',0,40,1],
  ['clayStick','Digging','Most moist clay that sticks in a bucket or bed when tipped',0.25,'pct',0,100,1],['clayShake','Digging','How much each shake knocks loose',0.3,'pct',0,100,5],
  ['packRate','Excavator','How fast wet clay packs into the tracks',1,'pct',0,500,5],['packDrag','Excavator','How much packed tracks drag',0.6,'pct',0,90,5],
  ['packShed','Excavator','How fast packed clay drops off',1,'pct',0,500,5],
  ['caveDepth','Cave-ins','Walls start to cave in deeper than',1.2,'ft',1,30,0.5],['caveSpoil','Cave-ins','Spoil this close to the edge loads the wall',0.64,'ft',0,10,0.5],
  // the townsfolk (townfolk.js): how fast the town's cars drive its streets and its people walk
  ['tfCarV','Town','Town traffic speed',11.2,'mph',5,45,1],['tfWalk','Town','Townsfolk walking pace',1.3,'mph',1,5,0.1],['tfBlend','Town','Townsfolk: one movement eases into the next over',0.3,'s',0,1.5,0.05],['tfFeet','Town','Townsfolk close by (Ultra graphics): feet set on the steps, curbs and slopes under them',1,'pct',0,100,5],['tfFace','Town','Townsfolk close by (Ultra graphics): blinking, moving eyes and lips that move as they talk (how much the lips open)',1,'pct',0,150,5],['tfTurn','Town','Townsfolk: fastest they turn while walking',3.5,'deg',60,720,10],['tfLean','Town','Townsfolk: how much they lean into turns and with their pace',1,'pct',0,300,10],['tfGlance','Town','Townsfolk close by (Ultra graphics): how often they glance at you',1,'pct',0,300,10],['stEvery','Town','Shop windows: how often the street they reflect is taken again (High and Ultra)',6,'s',1,60,1],['tfLook','Town','Townsfolk skin and cloth: light through skin edges and the sheen of cloth',1,'pct',0,200,5],['tfWay','Town','Townsfolk (High and Ultra graphics): room they make for you on foot as they pass (your machine gets 2 ft more; 0 off)',1.2,'ft',0,8,0.5],['tfUltraR','Town','Ultra graphics: townsfolk shown in full detail within',6,'ft',6,40,1],['tfUltraPre','Town','Ultra graphics: full-detail townsfolk loaded ahead within',25,'ft',20,250,5],['tfUltraKeep','Town','Ultra graphics: full-detail townsfolk looks kept loaded (each about 60 MB of graphics memory)',8,'n',2,24,1],['townZ','Town','Machines on the islands hidden once you are this far south (town)',420,'ft',1000,2300,10],
  // which townsfolk characters stay home: one bit per character, in models/peds/peds.json order (bit 0 = cal_m); set on the Townsfolk page
  ['tfOut','Town','Townsfolk left out (a bit per character; set it on the Townsfolk page)',0,'n',0,4294967295,1],
  // the town's life (town.js): money, shop hours, greetings and talk
  ['cashStart','Town','Money in your wallet when you start (added to what the work has paid)',250,'usd',0,10000,10],
  ['pepBoost','Town','A coffee or a meal from a shop: walking and running faster by',0.12,'pct',0,50,1],['pepTime','Town','A coffee or a meal lasts',180,'s',10,900,10],
  ['barCrowd','Town','The bar: how loud the crowd is',0.6,'pct',0,100,5],['barMusic','Town','The bar: how loud the band is',0.7,'pct',0,100,5],['barHouse','Town','The bar: how loud the music on its speakers is (nights without the band)',0.35,'pct',0,100,5],
  ['barBand','Town','The bar: nights a week with a band on the roof (Friday and Saturday first)',2,'n',0,7,1],
  ['barBuzz','Town','The bar: how much a few beers sway your view',1,'pct',0,200,10],['barBuzzTime','Town','The bar: a beer wears off in',240,'s',30,1200,30],
  // street life (street.js): the town bus and the delivery van, and the town's sounds and night light
  ['stlBusGap','Town','The town bus comes by every',240,'s',60,1800,10],['stlBusWait','Town','Most townsfolk waiting at the bus stop',4,'n',0,8,1],
  ['stlVanGap','Town','A delivery van pulls up at a shop every',300,'s',60,1800,10],
  ['stlChat','Town','Sound: the chatter along Main Street',0.5,'pct',0,200,5],['stlBell','Town','Sound: shop door bells',0.5,'pct',0,200,5],
  ['stlHiss','Town','Sound: the bus\'s air brakes',0.7,'pct',0,200,5],['stlMarina','Town','Sound: the marina (gulls, rigging, water on the hulls)',0.6,'pct',0,200,5],
  ['stlSpill','Town','Shop light on the sidewalk at night',1,'pct',0,200,5],
  ['tfQuiet','Town','People out at the quietest hour of the night, of the busiest',0.12,'pct',0,100,1],
  // the shops' comings and goings (townfolk.js, tfEnt): passersby turning in, how long they stay, how many on their way
  // in or out at once, what they come out holding, and the staff's hours either side of the shop's
  ['tfShopGo','Town','Passersby who turn into an open shop at its busiest hour',0.35,'pct',0,100,5],['tfShopStay','Town','Customers stay in a shop about',45,'s',5,600,5],
  ['tfShopTransit','Town','Most townsfolk walking into or out of shops at once',12,'n',0,30,1],['tfCarry','Town','Customers who come out carrying a bag or a cup',0.6,'pct',0,100,5],
  ['tfStaffGap','Town','Shop staff come in before opening and go home after closing by',1200,'min',0,120,5],
  ['greetChance','Town','Passersby who greet you as you walk by',0.08,'pct',0,100,5],['greetGap','Town','The least time between greetings',45,'s',0,300,5],
  // townsfolk talk (talk.js): who joins in, how far off it is heard, and what makes them remark on a machine
  ['talkSeeR','Town','Townsfolk talk only within this far of you (or the machine you drive)',36.6,'ft',30,400,5],
  ['talkHearR','Town','Townsfolk talking aloud are heard within this far of the camera, fading with distance',24.4,'ft',10,300,5],
  ['talkWallK','Town','How much of a voice in a room you are not in (or outside your cab) gets through its walls and doors',1,'',0,3,0.1],
  ['talkMurmur','Town','How loud the murmur of a voice through a wall is',1,'',0,3,0.1],
  ['talkChatR','Town','Two townsfolk talk to each other within',3.05,'ft',3,40,1],
  ['talkRoadR','Town','A machine you drive this close to someone gets a word from them',4.6,'ft',3,60,1],
  ['talkRoadV','Town','Going past them faster than this, it nearly had them',2.2,'mph',1,30,0.5],
  ['talkSightR','Town','Townsfolk notice machines within',15.2,'ft',10,200,5],
  ['talkStillR','Town','Townsfolk notice someone lying still within',7.6,'ft',5,100,5],
  ['talkGroupR','Town','Talking to everyone reaches the townsfolk within',6.1,'ft',5,60,1],
  ['talkGoT','Town','Townsfolk walk over to look at something for up to',12,'s',2,60,1],
  ['talkPlanGap','Town','With a model speaking, it picks a townsperson\'s errand at most every',15,'s',5,300,5],
  // telling them what to do (orders.js)
  ['ordFollowT','Town','Told to follow you, a townsperson keeps with you for up to',600,'s',30,3600,30],
  ['ordStayT','Town','Told to wait, a townsperson waits for',60,'s',5,600,5],
  ['ordLostR','Town','Someone following or coming to you gives up once you are this far off in a machine or indoors',61,'ft',30,600,10],
  ['ordHearR','Town','Told by name, a townsperson hears you within',12.2,'ft',10,120,5],
  ['ordSpite','Town','Townsfolk who think less of you than this (-100 to 100) won\'t do what you ask',-30,'n',-100,100,5],
  // pursuits (pursuits.js)
  ['roMs','Town','Townsfolk finding their way across town may take this long each frame',2.5,'ms',0.5,10,0.5],
  ['ndPress','Town','A townsperson goes to do something about a need (hungry, thirsty, tired, bored, lonely: 0 to 1) once it passes about',0.62,'n',0.3,1,0.02],
  ['dyPlan','Town','Two friends chatting by day make a plan to meet later this often',0.2,'pct',0,100,5],
  ['tkNotice','Town','Someone at a loose end looks up and says hello as you walk up this often (the rest carry on with their lives)',0.12,'pct',0,100,1],
  ['dyGroup','Town','Friends of friends who join a plan, at most',3,'n',0,6,1],['dyInvite','Town','Someone with plans who likes you asks you along this often when you talk to them',0.6,'pct',0,100,5],
  ['dyGossip','Town','Two townsfolk talking pass on news of someone else this often',0.15,'pct',0,100,5],
  ['soClose','Town','Two townsfolk this close (bond 0 to 1) go places together',0.5,'n',0,1,0.05],['soAlong','Town','Someone close comes along when a townsperson sets off on an errand this often',0.5,'pct',0,100,5],
  ['soJoin','Town','Someone at a loose end walks over to join friends chatting this often (a try every 3 s)',0.5,'pct',0,100,5],
  ['acRest','Town','Someone seated in a place gets up to go to the restroom this often when they change what they are doing',0.06,'pct',0,100,1],
  ['cpClose','Town','Two single townsfolk this close (bond 0 to 1) may start seeing each other',0.62,'n',0,1,0.02],['cpSplit','Town','A couple breaks up when their bond falls below',0.3,'n',-1,1,0.05],
  ['cpStart','Town','How likely a new couple is, checked every 5 s (at most one a game day)',0.05,'pct',0,100,1],
  ['talkLogR','Town','The conversation box shows what is said within this far of you',15.2,'ft',10,200,5],
  ['soChatGap','Town','Townsfolk with someone beside them say something about this often',16,'s',2,60,1],['soChatMax','Town','At most this many townsfolk working out a line at once',3,'n',1,30,1],
  ['soChatPaid','Town','With a model speaking, a new conversation among the townsfolk at most every',8,'s',2,120,1],
  ['puShare','Town','Share of the townsfolk who fit a pursuit that have one',0.6,'pct',0,100,5],
  ['puGap','Town','A townsperson goes off on their pursuit again after about',240,'s',30,3600,30],
  ['puMax','Town','At most this many townsfolk off on their pursuits at once',5,'n',0,20,1],
  // what townsfolk remember of seeing you in the shops (lives.js, FM): how often they bring it up, for how long, and
  // how many times in a shop together before you are a familiar face
  ['memSay','Town','Townsfolk who bring up seeing you in a shop when they meet you',0.4,'pct',0,100,5],
  ['memDays','Town','Townsfolk remember seeing you in a shop for (game days)',7,'n',1,30,1],
  ['memFamiliar','Town','Times in the shops together before they greet you as a familiar face',3,'n',1,20,1],
  // indoors (interiors.js): how the eye adjusts in a shop or house, and its room light (Medium graphics and up)
  ['inAdapt','Town','Indoors, the view brightens by',0.9,'pct',0,300,5],['inLamp','Town','Indoors, the room light',1.6,'n',0,6,0.1],
  ['craneSpan','Bridges','The crane builds a steel span in about',240,'min',1,60,1],
  ['caveRate','Cave-ins','How fast a bad wall gives way (0% = never)',1,'pct',0,500,5],['caveWarn','Cave-ins','Dirt trickles off the lip for',2.2,'s',0,20,0.5],
  // only drawn on High graphics (Graphics → Material relief); how the ground looks, not what it does, so every device may use the same numbers
  ['pbrRelief','Ground look','Relief: how deep the bumps in gravel, brick and concrete look',1,'pct',0,300,5],
  ['pbrDepth','Ground look','Relief: how far painted bricks, stones and gravel stand up out of their joints',0.012,'in',0,2,0.05],
  ['pbrSheen','Ground look','Sheen: how strong the glints on wet and shiny ground are',1,'pct',0,300,5],
  ['pbrRain','Ground look','Extra sheen while it rains',1,'pct',0,400,5],['pbrGround','Ground look','Relief: how bumpy the natural dirt and grass look',0.9,'pct',0,300,5],['pbrGroundFar','Ground look','Relief: the larger lumps and hollows, out to a few hundred feet',0.6,'pct',0,300,5],
  ['pebN','Ground look','How many pebbles, stones and sticks lie about (Medium and up)',1,'pct',0,300,5],
  ['mtnHaze','Mountains','How hazy the mountains look (Medium and up)',1,'pct',20,300,5],['mtnGlow','Mountains','How much the haze glows toward the sun',1,'pct',0,300,5],['mtnSnow','Mountains','Snow line on the mountains, above the lake',330,'ft',30,600,5],
  
  ['pbrFace','Ground look','Relief: how deep the bucket-tooth grooves, cracks, pebbles and roots on dug faces look',1,'pct',0,300,5],
  ['pbrSpoil','Ground look','Dug dirt: how cloddy and stony spoil looks, and how plain the soil layers show on cut faces',1,'pct',0,300,5],
  ['townBoard','Ground look','Town boardwalk: its wood (0 brown weathered, 1 silver grey, 2 driftwood, 3 mossy tan, 4 new cedar, 5 dark stained)',0,'n',0,5,1],
  ['lineWear','Ground look','Road paint: how worn the lines, crosswalks and stop bars look (brick wears most)',1,'pct',0,180,5],
  ['stRelief','Ground look','Relief: how far the bricks and cobbles of brick and cobblestone streets stand up',1,'pct',0,300,5],
  // the camera with a mouse: a click on the scene takes the mouse and moving it looks round (Esc lets it go); the chase
  // camera swings round behind a turning machine and drifts back behind it while it moves (main.js, controls.js)
  ['mouseLook','Camera','Mouse look speed',1,'pct',20,400,5],['camFollow','Camera','How quickly the chase camera swings round behind a turning machine',1,'pct',10,400,5],
  ['camBack','Camera','The chase camera drifts back behind a moving machine this long after you last turned it (0 = never)',2.5,'s',0,30,0.5],
  ['rumble','Controller','How hard the controller shakes (Xbox pad and Quest controllers; 0% = off)',1,'pct',0,200,5],
  ['fxAo','Screen effects','Shade where things meet and in hollows (Ultra)',1,'pct',0,200,5],['fxAoR','Screen effects','How far that shade reaches',1.6,'ft',0.5,10,0.25],
  ['fxBloom','Screen effects','Glow round bright light (Ultra)',0.2,'pct',0,200,5],['fxBloomThr','Screen effects','How bright light must be to glow',0.88,'pct',40,99,1],
  ['fxCon','Screen effects','Contrast of the colour grade (Ultra)',0.3,'pct',0,100,5],['fxSat','Screen effects','Colour strength of the grade',0.97,'pct',50,150,1],
  ['stBake','Screen effects','Strength of the street baked into the shop windows (Street in shop windows, still)',1,'pct',0,300,5],
  ['fxShaft','Screen effects','Sunbeams with a low sun (Ultra, Light in the air)',1,'pct',0,300,5],
  ['wetRef','Screen effects','How strongly wet paving mirrors the street: lamps, signs and headlights streaked toward you',1,'pct',0,200,5],
  ['lndK','Screen effects','Light pools from town lamps, lit shop fronts, signs and headlights (Light on the ground)',1,'pct',0,300,5],
  ['lampBeam','Screen effects','Beams of light under lamps on damp nights (Ultra, Light in the air)',1,'pct',0,300,5],
  ['fxTod','Screen effects','Grade follows the time of day: cooler mornings, warm golden hour, cool and grey at night (with the colour grade; 0% = the same all day)',1,'pct',0,200,5],
  ['fxVig','Screen effects','Darker corners (vignette)',0.22,'pct',0,80,2],
  // the machines' wear and paint (High, models.js wearPatch)
  ['exhaust','Machines','How much the engines smoke from their stacks (0 = none)',1,'pct',0,300,5],
  ['machWear','Machines','How worn the machines look: chipped paint, polished and rusty steel, dust (High)',1,'pct',0,200,5],['machCoat','Machines','Gloss of the clear coat on machine paint (High)',0.6,'pct',0,100,5],
  ['fxBounce','Screen effects','Light bounced off nearby things onto others, taking their colour (Ultra, with Contact shade)',1,'pct',0,300,5],
  ['fxContact','Screen effects','Fine sun shadows where small things touch (Ultra, with Contact shade)',0.55,'pct',0,100,5],['fxContactL','Screen effects','How far those fine shadows reach',0.6,'ft',0.1,3,0.05],
  ['fxWarm','Screen effects','Warm light and cool shade in the colour grade',0.4,'pct',0,100,5],['fxSharp','Screen effects','Sharpening (with the colour grade)',0.35,'pct',0,100,5],['fxAA','Screen effects','Edge smoothing strength',1,'pct',0,100,5],
  ['fxDof','Screen effects','Far blur, like a camera lens (with the colour grade; 0% = off)',0.5,'pct',0,100,5],
  // Ultra lighting (post.js): how much the sky colours the shade, how soft the sun's shadows get, the rain on the machines
  ['ultraSky','Ultra','Sky lighting: how much the sky as it is colours the shade and reflections',1,'pct',0,200,5],
  ['ultraShSoft','Ultra','Soft sun shadows: blur per foot a shadow falls from what casts it',0.03,'pct',0,10,0.5],
  ['ultraDrops','Ultra','Rain on machines: how many beads and runs of water',1,'pct',0,300,5],
  ['lakeRef','Ultra','Shores in the lake: how strongly the lake mirrors the cliffs, islands and town (High and Ultra)',1,'pct',0,100,5],
  ['ultraWetGround','Ultra','Wet ground shine: how strongly soaked dirt and mud mirror the sky',1,'pct',0,300,5],
  // light and haze (core.js, post.js): the far shadows' redraw, the haze toward the sun and low down, the ground's bounce
  ['csmEvery','Light and haze','Far shadows: drawn again every this many frames while you stand or walk straight (more is faster, but far-off moving things\' shadows lag; a turn or a long walk draws them at once)',20,'n',1,120,1],
  ['hazeSun','Light and haze','How strongly the haze takes the sky\'s colour round the horizon: warm toward the sun, bluer away from it',1,'pct',0,200,5],
  ['hazeLow','Light and haze','How much thinner the haze is up high than low over the lake',0.6,'pct',0,100,5],
  ['shHold','Light and haze','The near shadows stay put until you move this far, so the still world\'s shadow is kept, not drawn again each frame (0 off)',3,'ft',0,30,1],['shGate','Light and haze','Never wait for a shader: something whose shader is not built yet is kept out of the picture until it is (1 on, 0 off)',1,'n',0,1,1],['shTurn','Light and haze','…or until the sun has turned this many degrees (a game day is 48 real minutes by default, so 1.5 is a redraw about every 12 s)',1.5,'n',0.05,6,0.05],
  ['shAhead','Light and haze','How far the sharp near shadows are pushed ahead of the camera, as a share of their reach',0.35,'pct',0,60,5],
  // the eye adjusting outdoors (post.js aeRead)
  ['autoExp','Light and haze','Eye adjusting: how much of the way the brightness follows what you look at (0% = off)',1,'pct',0,200,5],
  ['aeKey','Light and haze','Eye adjusting: how bright it aims to keep the picture',0.21,'pct',5,60,1],
  ['aeSpeed','Light and haze','Eye adjusting: how long it takes to adjust',1.5,'s',0.2,10,0.1],
  ['aeMax','Light and haze','Eye adjusting: the most it brightens the picture',1.6,'pct',100,300,5],
  ['aeMin','Light and haze','Eye adjusting: the most it darkens the picture',0.7,'pct',30,100,5],
  ['bounce','Light and haze','Sunlight thrown back up off the ground onto the shady undersides and sides of things',1,'pct',0,300,5],
  ['pbrFar','Ground look','Relief fades out by',180*0.3048,'ft',60,600,10],
  ['treeSway','Trees','How much the trees and undergrowth sway in the breeze',1,'pct',0,400,5],['treeGlow','Trees','How much sunlight shines through the leaves',1,'pct',0,300,5],['treeMidK','Trees','Trees in full detail out to this share of the tree distance (Graphics); past it, out to the tree distance, they keep their branches with half the leaf cards, each larger',0.45,'pct',10,100,5],
  // the freight line far across the lake (train.js)
  ['trSpeed','Train','The distant trains run at',35*0.44704,'mph',10,80,1],['trEvery','Train','A train comes out of the tunnel every',300,'min',1,60,1],
  // how the clock runs (☰ menu, Time) and how dark the night gets
  ['dayLen','Day and night','A whole day (24 hours) passes in',2880,'min',2,1440,1],
  // island time (isle.js): the island's calendar is the real one (Central time): the day of the week, the season, storms and
  // what they leave, the weekend fishing run, Oasis Fuel going up a stage each day you play
  ['isleReal','Island time','The days of the week and the seasons follow the real calendar (1 yes, 0 the game clock\'s own)',1,'n',0,1,1],
  ['isleStorm','Island time','How often a day brings a storm (100% = about one spring day in three)',1,'pct',0,300,5],
  ['isleDebris','Island time','Pieces a storm leaves down to clear',10,'n',0,30,1],
  ['islePay','Island time','Pay for clearing a piece after a storm',25,'usd',0,500,1],
  ['isleFish','Island time','Fishing boats out of the marina on a weekend morning',2,'n',0,2,1],
  // the season on the land (season.js): 0 shows today's; another day of the year (1 Jan 1 ... 365 Dec 31) to look at
  ['seasonDay','Island time','The day of the year the trees and grass show (0 today; 1 Jan 1, 105 mid-April, 200 mid-July, 290 mid-October, 340 early December)',0,'n',0,365,1],
  ['seasonGrass','Island time','How brown the grass goes in winter',0.62,'pct',0,100,5],
  ['windDay','Island time','The day\'s wind (grass, trees, rain and the square\'s flag follow it; 0 calm)',1,'pct',0,300,5],
  ['litter','Island time','Fallen leaves under the trees and in the gutters, and grit after storms (0 none)',1,'pct',0,100,5],
  ['prints','Island time','Wet footprints and tyre tracks on hard ground after rain (1 yes, 0 none)',1,'n',0,1,1],
  ['printDry','Island time','How long wet prints and tracks take to dry',120,'s',10,600,5],
  ['seasonCold','Island time','Cold mornings: 0 by the real day (frost most winter mornings, now and then a light snow), 1 show a frost, 2 show a snow day',0,'n',0,2,1],
  ['holiday','Island time','Holiday decorations in town: 0 by the real date (Halloween in October, Christmas from Thanksgiving to Jan 6, the Fourth around July 4), 1 show Halloween, 2 Christmas, 3 the Fourth, 4 none',0,'n',0,4,1],
  ['airTemp','Island time','Warmer or colder than the day would be (degrees F): below about 55 F chimneys smoke, below 45 F houses breathe vapour from their roofs, below 40 F you see breath',0,'n',-40,40,1],
  ['critters','Island time','Small life by the season (fireflies, moths at the lamps, dragonflies, fish rising): how many of each, 1 as many as the season brings, 0 none',1,'n',0,3,0.1],
  ['leafFall','Island time','Leaves falling from the leaf trees in October and November: 1 as many as the day brings, 0 none',1,'n',0,3,0.1],
  ['realShots','Island time','Realism check: ten pictures of the same views at the end of each island tour test, shown beside real photos on docs/realism.html (1 yes, 0 none)',1,'n',0,1,1],
  ['birds','Island time','Birds: gulls over the marina, crows on the wires, songbirds under the trees (1 yes, 0 none)',1,'n',0,1,1],
  ['washRain','Island time','How fast rain washes the machines clean',1,'pct',0,500,5],
  ['washHose','Island time','How long hosing a machine down takes',6,'s',1,30,0.5],
  ['roomLights','Island time','Homes light up room by room through the evening (1 yes, 0 every room at dusk)',1,'n',0,1,1],
  ['nightLight','Day and night','Moonlight and starlight at night',1,'pct',0,400,5],
  // the clouds in 3D (storm.js, Medium graphics and up)
  ['clBase','Weather','Cloud base height',460,'ft',500,6000,50],['clDense','Weather','How thick the clouds are',1,'pct',20,400,5],
  ['clGlow','Clouds','Afterglow: cloud bases lit red and orange from below for a while after sunset and before sunrise',1,'pct',0,200,5],['clShadow','Weather','How dark the cloud shadows on the ground are',0.8,'pct',0,100,5],
  ['mist','Weather','Morning mist over the lake and low ground on cool still mornings (0 never)',1,'pct',0,300,5],['clCirrus','Weather','High thin cloud',1,'pct',0,200,5],['clDay','Weather','A different sky each day: high thin cloud, summer afternoon towers or a grey lid (0: always the fair sky)',1,'pct',0,100,100],['clBeams','Weather','Sunbeams between the clouds',1,'pct',0,300,5],
  ['clRainbow','Weather','Rainbows after rain',1,'pct',0,200,5],
  ['lampLight','Day and night','Headlights, lamps and lit windows',1,'pct',0,300,5],
  // the lights of the town's buildings from Building Forge (forgetown.js bfLightTick): how bright the real ones are, how
  // near the camera a light must be to hold one, and how many real lights at once on each Graphics level (Low has none)
  ['bfJoin','Screen effects','Building Forge buildings draw their plain-coloured parts (no picture: furniture frames, trim, doors) joined into one piece per building, with the same colours and shine (far fewer draws in town; 0 off, takes effect on the next load)',1,'n',0,1,1],
  ['bfSee','Screen effects','Building Forge buildings draw their furniture and insides from outside only while one of their windows or outside doors is in view (0 always draws them)',1,'n',0,1,1],
  ['memBudget','Screen effects','Graphics memory budget: the meter\'s memory figure turns amber past four fifths of this and red over it, and the load report notes when it is passed, in MB (0 no budget)',2500,'n',0,8000,100],
  ['bfCull','Screen effects','Building Forge buildings: only the ones in view are drawn (before, one house of a kind in view drew every house of that kind; 0 off)',1,'n',0,1,1],
  ['bfShare','Screen effects','Building Forge buildings share one copy of each material that is the same in several of them (fewer for the game to switch between each frame; 0 off, takes effect on the next load)',1,'n',0,1,1],
  ['bfFade','Day and night','Building Forge buildings: furniture and rooms fade in as you come near instead of popping (0 off)',1,'pct',0,100,100],
  ['bfEnv','Day and night','Building Forge buildings: how much sky light their materials take (more reads lighter and shinier, as in Daylight House Studio)',0.8,'pct',0,300,5],
  ['bfIn','Town','Town buildings from Building Forge: their insides (floors, inside walls) drawn within (0 always)',60,'ft',0,800,10],['bfDoor','Town','…and their doors drawn within (0 always)',150,'ft',0,1500,25],
  ['bfLight','Day and night','Building lights: how bright the lamps and ceiling lights in the town\'s buildings shine',1,'pct',0,400,5],
  ['bfGlow','Day and night','Lit buildings: the warm glow that fills a building whose lights are on, seen from the street too (Medium graphics and up)',1,'pct',0,400,5],
  ['bfGlowFar','Day and night','Lit buildings: glow in the ones within',55,'ft',50,3000,50],
  ['bfLtFar','Day and night','Building lights: real light only from the ones within',30,'ft',30,300,5],
  ['bfLtFill','Day and night','Building lights: the warm light that fills a lit room you are in',1,'pct',0,400,5],
  ['bfLtMed','Day and night','Building lights: real lights at once on Medium graphics (each costs every pixel a little)',2,'n',0,8,1],
  ['bfLtHigh','Day and night','Building lights: real lights at once on High graphics',4,'n',0,8,1],
  ['bfLtUltra','Day and night','Building lights: real lights at once on Ultra graphics',6,'n',0,8,1],
  // a room's own light (forgetown.js inRoomTick; High and Ultra graphics)
  ['inBounce','Day and night','Inside: how strongly the room you are in lights itself (light bounced off its walls, floor and ceiling, and its reflections)',1,'pct',0,300,5],
  ['inEvery','Day and night','Inside: how often the room\'s light is measured again',4,'s',1,30,1],
  // fuel and pay (fuel.js)
  ['fuelUse','Work and pay','Fuel use (100% burns what the real machine does in an hour of game time; does nothing while fuel burn is off, FUEL_BURN in fuel.js)',1,'pct',0,500,5],
  ['fuelPrice','Work and pay','Fuel price, a gallon (does nothing while fuel burn is off)',3.85,'usd',0,20,0.05],
  ['payDig','Work and pay','Pay for dirt dug, a yd³',9,'usd',0,200,0.5],['payHaul','Work and pay','Pay for dirt hauled off in the truck, a yd³',14,'usd',0,200,0.5],
  ['paySkid','Work and pay','Pay for dirt moved by the skid steer, a yd³',6,'usd',0,200,0.5],['payMow','Work and pay','Pay for grass mowed, a 1,000 sq ft',8,'usd',0,200,0.5],
  ['sleepStill','Screen effects','Things standing still skip working out where they are each frame until they move, and hidden things until they show (less work for the game\'s code; 0 off)',1,'n',0,1,1],['boatFar','Screen effects','Boats at the marina are drawn plainer past this distance (a lighter model; 0 never)',45,'ft',30,600,10],['farCull','Screen effects','Far parts left out: a separate part smaller than this many pixels across on screen is not drawn (0 draws everything)',5,'n',0,30,0.5],
  ['jobPar','Work and pay','Job par times (100% is the game\'s own; more gives longer to earn the on-time star)',1,'pct',25,400,5],
  ['jobOnTime','Work and pay','Job bonus for finishing inside par',0.25,'pct',0,200,5],['jobClean','Work and pay','Job bonus for a clean job (no line strike or cave-in)',0.25,'pct',0,200,5],
  ['jobRankPay','Work and pay','Job bonus added for each rank you hold',0.05,'pct',0,100,1],
  // VR headset (vr.js): how the right stick turns you on foot
  ['vrTurn','VR','Turn speed on foot with the right stick (0 = 30° snap steps)',120*Math.PI/180,'deg',0,360,5],
  ['vrComfort','VR','Comfort vignette: how far the view darkens at its edges while you drive fast or turn (0 = off)',0.5,'pct',0,100,5]];
// unit: [shown = code value × factor, label]
const TUNE_U={mph:[1/0.44704,'mph'],ft:[1/0.3048,'ft'],fts:[1/0.3048,'ft/s'],deg:[180/Math.PI,'°/s'],yd3:[1.307951,'yd³'],pct:[100,'%'],s:[1,'s'],min:[1/60,'min'],in:[1/0.0254,'in'],n:[1,''],usd:[1,'$'],ms:[1,'ms']};
const tuneShow=(e,v)=>v*TUNE_U[e[4]][0];
const tuneCode=(e,d)=>d/TUNE_U[e[4]][0];
// the values the game runs on
const TU={};
const tune={live:null,draft:null};
const TUNE_LS='bhd_tune',TUNE_LIVE_LS='bhd_tune_live';
// a tuning from anywhere (a save, the server, a paste): known keys only, each kept within its range
function tuneNorm(o){const s={v:1,t:0,set:{}};if(!o||typeof o!=='object')return s;s.t=+o.t||0;
  if(o.set&&typeof o.set==='object')for(const e of TUNE){const v=+o.set[e[0]];if(o.set[e[0]]===undefined||!isFinite(v))continue;
    const a=tuneCode(e,e[5]),b=tuneCode(e,e[6]);s.set[e[0]]=Math.min(Math.max(a,b),Math.max(Math.min(a,b),v))}
  return s}
function tuneParse(t){try{return t?tuneNorm(JSON.parse(t)):null}catch(e){return null}}
function tuneLs(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){}return null}
// this device's unpublished tuning while the owner tries it, else the live one, else the game's own numbers
function tuneUse(){const s=(tune.draft||tune.live||{set:{}}).set;for(const e of TUNE)TU[e[0]]=s[e[0]]!==undefined?s[e[0]]:e[3]}
tune.live=tuneParse(tuneLs(TUNE_LIVE_LS));tune.draft=tuneParse(tuneLs(TUNE_LS));tuneUse();
