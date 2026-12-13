/* Exercises. Poses are side-view joint positions in a 200x200 box, floor at y=185.
   Order: head, shoulder, elbow, hand, hip, knee, foot, [knee2, foot2] */
const P = {
  stand:   [100,35, 100,57, 102,85, 104,112, 100,108, 101,146, 100,185],
  squat:   [112,73, 102,93, 122,107, 144,100, 78,138, 116,145, 100,185],
  barTop:  [100,35, 100,57, 84,74, 98,57, 100,108, 101,146, 100,185],
  barBot:  [116,72, 104,91, 88,108, 102,91, 78,138, 116,145, 100,185],
  hinge:   [148,84, 130,95, 132,122, 132,148, 80,112, 98,148, 100,185],
  dlTop:   [100,35, 100,57, 102,86, 104,116, 100,108, 101,146, 100,185],
  dlBot:   [142,88, 126,101, 122,130, 118,160, 76,130, 116,148, 100,185],
  plankUp: [160,112, 140,121, 141,150, 142,181, 90,140, 62,158, 32,178],
  plankDn: [160,150, 140,157, 118,152, 142,181, 90,164, 62,170, 32,180],
  kneeUp:  [156,108, 137,118, 139,150, 142,181, 100,146, 76,178, 48,162],
  kneeDn:  [158,148, 139,156, 116,154, 142,181, 100,168, 76,180, 48,164],
  pikeUp:  [134,116, 128,94, 148,136, 160,181, 90,68, 68,126, 48,181],
  pikeDn:  [152,162, 136,136, 162,148, 160,181, 94,80, 70,130, 48,181],
  lungeUp: [100,35, 100,57, 102,85, 103,112, 100,108, 118,145, 124,185, 82,145, 68,182],
  lungeDn: [100,62, 100,84, 102,112, 103,138, 100,135, 134,146, 130,185, 88,176, 58,180],
  bridgeDn:[40,172, 58,177, 80,181, 102,182, 110,176, 138,142, 152,185],
  bridgeUp:[40,172, 60,170, 82,180, 104,182, 108,138, 144,142, 152,185],
  curlTop: [100,35, 100,57, 102,86, 118,62, 100,108, 101,146, 100,185],
  pressBot:[100,35, 100,57, 116,80, 114,52, 100,108, 101,146, 100,185],
  pressTop:[98,35, 100,57, 106,30, 104,4, 100,108, 101,146, 100,185],
  raiseTop:[100,35, 100,57, 126,59, 154,56, 100,108, 101,146, 100,185],
  pullBot: [100,52, 100,74, 104,44, 108,14, 100,124, 116,156, 98,176],
  pullTop: [104,8, 100,30, 122,44, 108,14, 100,80, 116,112, 98,132],
  latTop:  [96,64, 98,86, 106,58, 116,32, 94,138, 134,140, 134,185],
  latBot:  [92,62, 96,84, 84,110, 108,90, 94,138, 134,140, 134,185],
  rowA:    [132,70, 118,84, 122,112, 126,140, 76,112, 100,146, 92,185],
  rowB:    [132,70, 118,84, 90,90, 108,112, 76,112, 100,146, 92,185],
  benchUp: [46,124, 66,130, 68,100, 70,70, 118,134, 148,142, 152,185],
  benchDn: [46,124, 66,130, 84,152, 72,120, 118,134, 148,142, 152,185],
  dipUp:   [96,62, 94,84, 90,110, 88,136, 104,134, 136,160, 164,185],
  dipDn:   [96,92, 94,114, 66,122, 88,136, 104,164, 140,168, 164,185],
  crunchA: [40,174, 60,178, 70,160, 52,166, 108,178, 136,142, 154,185],
  crunchB: [66,138, 76,156, 92,148, 74,140, 108,178, 136,142, 154,185],
  legDn:   [40,172, 60,176, 82,181, 104,182, 108,176, 144,172, 178,168],
  legUp:   [40,172, 60,176, 82,181, 104,182, 108,176, 116,134, 124,92],
  climbA:  [160,112, 140,121, 141,150, 142,181, 90,134, 62,158, 32,178, 122,160, 96,178],
  climbB:  [160,112, 140,121, 141,150, 142,181, 90,134, 122,160, 96,178, 62,158, 32,178],
  elbowPl: [160,132, 140,142, 142,180, 168,181, 90,152, 62,164, 32,178],
  elbowPl2:[160,129, 140,139, 142,180, 168,181, 90,149, 62,162, 32,178],
  jackA:   [100,35, 100,57, 108,84, 112,112, 100,108, 108,146, 114,185, 92,146, 86,185],
  jackB:   [100,40, 100,62, 130,42, 112,14, 100,112, 130,146, 148,182, 70,146, 52,182],
  calfUp:  [100,25, 100,47, 102,75, 104,102, 100,98, 101,136, 98,174],
  walkA:   [102,35, 100,57, 86,82, 82,108, 100,108, 122,142, 138,183, 86,146, 62,178],
  walkB:   [102,35, 100,57, 116,82, 128,104, 100,108, 86,146, 62,178, 122,142, 138,183]
};

/* id: [name, muscle, gear(gym|db|none|bar), a, b, prop, cues, mistake, form-check key, unit(reps|sec)] */
const RAW = {
  bsquat:['Barbell back squat','legs','gym','barTop','barBot','bar',['Bar on upper traps, feet shoulder width','Brace, then sit between your heels','Drive up through mid-foot'],'Heels lifting or knees caving in','squat'],
  goblet:['Goblet squat','legs','db','barTop','barBot','db',['Hold one weight at your chest','Elbows go inside your knees','Stay tall and stand up hard'],'Chest dropping forward','squat'],
  squat:['Bodyweight squat','legs','none','stand','squat','',['Feet shoulder width, toes slightly out','Hips back and down until thighs are level','Arms forward for balance'],'Cutting depth short','squat'],
  lunge:['Split lunge','legs','none','lungeUp','lungeDn','',['Long stance, torso upright','Drop the back knee straight down','Finish all reps, then switch legs'],'Front heel lifting','lunge'],
  rdl:['Romanian deadlift','hamstrings','gym','dlTop','hinge','bar',['Soft knees, bar against your legs','Push hips back until hamstrings pull','Squeeze glutes to stand'],'Rounding the lower back','hinge'],
  dlift:['Deadlift','back','gym','dlTop','dlBot','bar',['Bar over mid-foot','Flat back, chest up, pull the slack out','Push the floor away'],'Hips shooting up first','hinge'],
  bridge:['Glute bridge','glutes','none','bridgeDn','bridgeUp','',['Feet flat near your hips','Drive hips up and squeeze for 1 second','Ribs stay down'],'Arching the lower back','' ],
  calf:['Standing calf raise','calves','none','stand','calfUp','',['Rise as high as you can','Pause at the top','Lower for 2 seconds'],'Bouncing'],
  bench:['Barbell bench press','chest','gym','benchUp','benchDn','barbench',['Shoulder blades pinched together','Lower to mid-chest, elbows about 45 degrees','Press up and slightly back'],'Elbows flared straight out'],
  dbench:['Dumbbell bench press','chest','db','benchUp','benchDn','dbbench',['Feet planted, blades tucked','Lower until elbows pass the bench','Press without clanging the weights'],'Half range'],
  pushup:['Push-up','chest','none','plankUp','plankDn','',['Hands just wider than shoulders','Body in one straight line','Chest to a fist above the floor'],'Hips sagging','pushup'],
  kpush:['Knee push-up','chest','none','kneeUp','kneeDn','',['Straight line from knees to head','Lower slowly','Press all the way up'],'Hips staying high','pushup'],
  pike:['Pike push-up','shoulders','none','pikeUp','pikeDn','',['Hips high in an upside-down V','Head travels forward between hands','Press back up'],'Turning it into a flat push-up'],
  ohp:['Overhead press','shoulders','db','pressBot','pressTop','db',['Glutes and abs tight','Press straight up, head through','Lower to chin height'],'Leaning back','press'],
  latraise:['Lateral raise','shoulders','db','stand','raiseTop','db',['Light weight, slight elbow bend','Lift to shoulder height','Lower slowly'],'Swinging the body'],
  pulldown:['Lat pulldown','back','gym','latTop','latBot','cable',['Chest up, slight lean','Pull elbows to your sides','Control it back up'],'Yanking with momentum'],
  pullup:['Pull-up','back','bar','pullBot','pullTop','pullbar',['Start from a full hang','Drive elbows down','Chin over the bar'],'Kipping and half reps'],
  dbrow:['Bent-over row','back','db','rowA','rowB','db',['Hinge to about 45 degrees','Pull to your lower ribs','No torso bounce'],'Rounded back'],
  towelrow:['Backpack row','back','none','rowA','rowB','bag',['Load a backpack with books or water bottles','Hinge, flat back','Pull to the belly and pause'],'Shrugging the shoulders'],
  curl:['Biceps curl','arms','db','stand','curlTop','db',['Elbows pinned to your sides','Curl without leaning','Lower for 2 seconds'],'Elbows drifting forward','curl'],
  dips:['Bench dip','arms','none','dipUp','dipDn','bench',['Hands on a sturdy chair or bench','Bend elbows to 90 degrees','Press up'],'Shoulders rolling forward'],
  plank:['Forearm plank','core','none','elbowPl','elbowPl2','',['Elbows under shoulders','Squeeze glutes and abs','Breathe normally'],'Hips sagging or piking','plank','sec'],
  crunch:['Crunch','core','none','crunchA','crunchB','',['Lower back stays down','Lift shoulder blades only','Exhale at the top'],'Pulling on the neck'],
  legraise:['Lying leg raise','core','none','legDn','legUp','',['Press lower back into the floor','Raise legs together','Lower until just before your back lifts'],'Back arching'],
  climber:['Mountain climber','conditioning','none','climbA','climbB','',['Hands under shoulders','Drive knees in fast','Hips stay level'],'Bouncing hips','','sec'],
  jacks:['Jumping jacks','conditioning','none','jackA','jackB','',['Land softly','Full arm swing','Keep a steady rhythm'],'Stomping','','sec'],
  walk:['Brisk walk or jog','conditioning','none','walkA','walkB','',['Talk-test pace: you can speak in short sentences','Swing the arms','Outdoors, treadmill or stairs'],'Going too hard too early','','sec']
};
const EX = {};
for (const [id, r] of Object.entries(RAW))
  EX[id] = {id, name:r[0], muscle:r[1], gear:r[2], a:P[r[3]], b:P[r[4]], prop:r[5], cues:r[6], mistake:r[7], check:r[8]||'', unit:r[9]||'reps'};

/* Each slot lists options in order of preference: gym, dumbbell, no equipment */
const SLOT = {
  squat:['bsquat','goblet','squat'], hinge:['rdl','bridge','bridge'], lunge:['lunge','lunge','lunge'],
  pull_heavy:['dlift','goblet','bridge'], hpush:['bench','dbench','pushup'], hpush2:['dbench','pushup','pushup'],
  vpush:['ohp','ohp','pike'], vpull:['pulldown','dbrow','towelrow'], row:['dbrow','dbrow','towelrow'],
  side:['latraise','latraise','pike'], bi:['curl','curl','towelrow'], tri:['dips','dips','dips'],
  core:['plank','plank','plank'], abs:['legraise','crunch','crunch'], calf:['calf','calf','calf'],
  cond:['climber','climber','climber'], jacks:['jacks','jacks','jacks'], walk:['walk','walk','walk']
};
const DAYS = {
  fullA:['Full body A',['squat','hpush','row','hinge','vpush','core']],
  fullB:['Full body B',['hinge','vpull','hpush2','lunge','side','abs']],
  fullC:['Full body C',['pull_heavy','vpush','vpull','lunge','hpush','cond']],
  upperA:['Upper body A',['hpush','vpull','vpush','row','bi','tri']],
  upperB:['Upper body B',['vpush','row','hpush2','vpull','side','bi']],
  lowerA:['Lower body A',['squat','hinge','lunge','calf','core']],
  lowerB:['Lower body B',['pull_heavy','squat','hinge','calf','abs']],
  push:['Push',['hpush','vpush','hpush2','side','tri','core']],
  pull:['Pull',['vpull','row','hinge','bi','abs']],
  legs:['Legs',['squat','hinge','lunge','calf','core']],
  cond:['Conditioning',['jacks','squat','climber','kpush','walk']]
};
const SPLIT = {2:['fullA','fullB'],3:['fullA','fullB','fullC'],4:['upperA','lowerA','upperB','lowerB'],5:['upperA','lowerA','push','pull','legs'],6:['push','pull','legs','push','pull','legs']};

/* Foods: [name, portion, kcal, protein, carbs, fat, type(veg|egg|nonveg), meal tags b l d s]
   Values are typical home-cooked estimates; oil and size change them a lot. */
const FOODS = [
 ['Idli','2 pieces',140,4,29,1,'veg','b'],['Plain dosa','1 medium',170,4,29,4,'veg','bd'],['Masala dosa','1',350,7,52,13,'veg','b'],
 ['Appam','2',240,4,48,3,'veg','bd'],['Puttu','1 piece',270,5,52,5,'veg','b'],['Idiyappam','3 pieces',220,4,48,1,'veg','bd'],
 ['Upma','1 bowl',250,6,38,8,'veg','b'],['Poha','1 bowl',270,5,45,8,'veg','b'],['Ven pongal','1 bowl',320,9,45,12,'veg','b'],
 ['Ragi mudde','1 ball',220,5,47,1,'veg','ld'],['Ragi porridge with milk','1 glass',210,8,34,5,'veg','bs'],['Oats with milk and banana','1 bowl',340,12,56,8,'veg','bs'],
 ['Chapati','2',210,6,36,5,'veg','bld'],['Kerala matta rice','1 cup cooked',220,5,46,1,'veg','ld'],['White rice','1 cup cooked',200,4,45,0,'veg','ld'],
 ['Curd rice','1 bowl',300,8,48,8,'veg','ld'],['Bisi bele bath','1 bowl',380,11,57,12,'veg','l'],['Vegetable biryani','1 plate',420,9,65,14,'veg','l'],
 ['Sambar','1 bowl',130,6,18,4,'veg','bld'],['Kadala curry','1 bowl',240,11,30,9,'veg','bld'],['Green gram (cherupayar) curry','1 bowl',200,13,30,3,'veg','bld'],
 ['Dal','1 bowl',180,11,24,5,'veg','ld'],['Rajma','1 bowl',220,12,32,5,'veg','ld'],['Paneer curry','1 bowl',320,16,10,24,'veg','ld'],
 ['Soya chunk curry','1 bowl (40 g dry)',220,22,16,7,'veg','ld'],['Avial','1 bowl',180,4,16,11,'veg','ld'],['Cabbage thoran','1 bowl',120,3,10,8,'veg','ld'],
 ['Beans poriyal','1 bowl',110,3,11,6,'veg','ld'],['Coconut chutney','2 tbsp',90,1,4,8,'veg','b'],['Curd','1 cup',120,7,9,6,'veg','lds'],
 ['Buttermilk (sambharam)','1 glass',45,3,5,1,'veg','ls'],['Milk (toned)','1 glass 250 ml',150,8,12,8,'veg','bs'],['Paneer, raw','100 g',290,19,4,22,'veg','s'],
 ['Sprouted green gram salad','1 bowl',150,10,26,1,'veg','s'],['Roasted chana','40 g',150,8,23,2,'veg','s'],['Peanuts','30 g',170,8,5,14,'veg','s'],
 ['Banana','1',105,1,27,0,'veg','s'],['Nendran banana, steamed','1',180,2,46,0,'veg','bs'],['Guava','1',70,3,15,1,'veg','s'],['Apple','1',95,0,25,0,'veg','s'],
 ['Boiled egg','2',155,13,1,11,'egg','bs'],['Egg omelette','2 eggs',210,13,2,16,'egg','b'],['Egg curry','2 eggs',290,15,8,22,'egg','bld'],['Egg bhurji','3 eggs',300,20,5,22,'egg','bd'],
 ['Chicken curry','150 g chicken',300,30,8,16,'nonveg','ld'],['Grilled or pan chicken','150 g',260,42,1,9,'nonveg','lds'],['Chicken biryani','1 plate',550,28,65,19,'nonveg','l'],
 ['Kerala fish curry (mathi)','2 pieces',230,24,5,13,'nonveg','ld'],['Fish fry','2 pieces',280,26,6,17,'nonveg','ld'],['Beef curry','150 g',360,32,6,23,'nonveg','ld'],['Beef fry','100 g',300,27,5,19,'nonveg','ld'],
 ['Porotta','2',520,9,66,24,'veg','d'],['Pazham pori','2',320,3,46,14,'veg','s'],['Samosa','1',260,5,30,14,'veg','s'],['Filter coffee with sugar','1 cup',90,3,11,4,'veg','s'],['Chai with sugar','1 cup',80,2,12,3,'veg','s'],
 ['Whey protein','1 scoop',120,24,3,2,'veg','s']
].map(f=>({name:f[0],portion:f[1],kcal:f[2],p:f[3],c:f[4],f:f[5],type:f[6],tags:f[7]}));

/* Meal templates: groups of food names per diet. The planner scales portions. */
const MEALS = {
  b:{veg:[['Idli','Sambar','Milk (toned)'],['Puttu','Green gram (cherupayar) curry'],['Oats with milk and banana','Roasted chana'],['Appam','Kadala curry','Curd']],
     egg:[['Idli','Sambar','Boiled egg'],['Puttu','Kadala curry','Boiled egg'],['Chapati','Egg bhurji'],['Appam','Egg curry']]},
  l:{veg:[['Kerala matta rice','Sambar','Cabbage thoran','Curd','Soya chunk curry'],['Chapati','Rajma','Beans poriyal','Curd'],['Ragi mudde','Sambar','Paneer curry']],
     egg:[['Kerala matta rice','Sambar','Cabbage thoran','Egg curry','Curd'],['Chapati','Dal','Egg bhurji','Buttermilk (sambharam)']],
     nonveg:[['Kerala matta rice','Kerala fish curry (mathi)','Cabbage thoran','Curd'],['Kerala matta rice','Chicken curry','Beans poriyal','Curd'],['Ragi mudde','Chicken curry','Buttermilk (sambharam)']]},
  s:{veg:[['Sprouted green gram salad','Banana'],['Roasted chana','Milk (toned)'],['Curd','Guava','Peanuts']],
     egg:[['Boiled egg','Banana'],['Sprouted green gram salad','Boiled egg']]},
  d:{veg:[['Chapati','Green gram (cherupayar) curry','Cabbage thoran'],['Idiyappam','Kadala curry'],['Chapati','Paneer curry']],
     egg:[['Chapati','Egg curry'],['Plain dosa','Sambar','Egg omelette']],
     nonveg:[['Chapati','Grilled or pan chicken','Beans poriyal'],['Idiyappam','Chicken curry'],['Chapati','Kerala fish curry (mathi)','Avial']]}
};
