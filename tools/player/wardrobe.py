# Corley's Island: the player's wardrobe and body controls for the character creator (js/look.js). Read by
# tools/player/build_player.py (in Blender) and tools/player/pack_player.py. Every piece is from MakeHuman's asset packs
# (CC0 or CC-BY, CREDITS.md). Ids are saved in players' looks (bhd_look): add, don't rename.
#   slot: hair, top, outer, bottom, shoes, hat, glasses (one of each worn; outer goes over the top)
#   asset: the MPFB asset (clothes/<asset> or hair/<asset>); name: what the creator shows
#   tint: the starting colour, or None for a piece shown in its own colours (not recoloured)
#   g: who it was made for (1 men, 0 women, None either); the creator lists every piece for everyone
HAIR = [
    dict(id='short02', name='Short', asset='short02', g=1),
    dict(id='short01', name='Cropped', asset='short01', g=1),
    dict(id='short03', name='Short, parted', asset='short03', g=1),
    dict(id='short04', name='Buzz', asset='short04', g=1),
    dict(id='messy', name='Messy', asset='cortu_short_messy_hair', g=1),
    dict(id='grump', name='Swept back', asset='elvs_grump_hair', g=1),
    dict(id='maxwell', name='Side part', asset='elvs_maxwell_hair', g=1),
    dict(id='afro', name='Afro', asset='afro01', g=None),
    dict(id='bob', name='Bob', asset='toigo_curled_under_bob', g=0),
    dict(id='bob_bangs', name='Bob with bangs', asset='toigo_blunt_bob_with_bangs', g=0),
    dict(id='pony', name='Ponytail', asset='ponytail01', g=0),
    dict(id='long', name='Long', asset='long01', g=0),
    dict(id='wavy', name='Wavy bob', asset='elvs_wavy_bob', g=0),
    dict(id='bun', name='Bun', asset='rehmanpolanski_hair_bun_brown', g=0),
    dict(id='braid', name='Braid', asset='elvs_double_mh_braid', g=0),
]
CLOTHES = [
    # tops
    dict(id='tee', slot='top', name='T-shirt', asset='elvs_crude_t-shirt_male', tint='#6d7378', g=1),
    dict(id='tee_f', slot='top', name='Fitted T-shirt', asset='joepal_crude_t-shirt_female', tint='#6d7378', g=0),
    dict(id='polo', slot='top', name='Polo shirt', asset='namuhekam_male_polo_shirt', tint='#2a3550', g=1),
    dict(id='shirt', slot='top', name='Button-down shirt', asset='elvs_male_shirt_untucked_bd1', tint='#a9c4e0', g=1),
    dict(id='fisher', slot='top', name='Fisherman sweater', asset='toigo_fisherman_sweater', tint='#3a4250', g=None),
    dict(id='knit1', slot='top', name='Knit sweater', asset='mindfront_knitted_sweater_01', tint='#24304a', g=None),
    dict(id='knit2', slot='top', name='Crew sweater', asset='mindfront_knitted_sweater_02', tint='#c9bca4', g=None),
    dict(id='sweater_f', slot='top', name='Soft sweater', asset='janexx_old_female_sweater', tint='#7e6f82', g=0),
    dict(id='coveralls', slot='top', name='Coveralls', asset='elvs_male_coveralls_1', tint='#3d4a5c', g=1, covers_legs=True),
    # over the top
    dict(id='hoodie', slot='outer', name='Hoodie', asset='elvs_hooded_sweat_jacket1', tint='#2f4a3a', g=None),
    dict(id='coat', slot='outer', name='Winter coat', asset='punkduck_winter_coat', tint='#2b3442', g=0),
    dict(id='hivis', slot='outer', name='Hi-vis vest', asset=None, tint=None, g=None),
    # bottoms
    dict(id='jeans', slot='bottom', name='Jeans', asset='punkduck_male_classic_jeans', tint='#34507a', g=1),
    dict(id='jeans_f', slot='bottom', name='Slim jeans', asset='punkduck_female_tight_jeans', tint='#3b4f73', g=0),
    dict(id='jeans_straight', slot='bottom', name='Straight jeans', asset='elvs_jeans_straight_leg', tint='#3b4f73', g=None),
    dict(id='cargo', slot='bottom', name='Cargo pants', asset='cortu_cargo_pants', tint='#4a4a3e', g=None),
    dict(id='wool', slot='bottom', name='Wool trousers', asset='toigo_wool_pants', tint='#4a4540', g=None),
    dict(id='trousers', slot='bottom', name='Trousers', asset='mindfront_male_trousers_2', tint='#3b3b40', g=1),
    dict(id='trousers_f', slot='bottom', name='Slacks', asset='mindfront_female_trousers_1', tint='#1d1d20', g=0),
    dict(id='shorts', slot='bottom', name='Shorts', asset='elvs_male_trouser_short_1', tint='#a89a74', g=1),
    # shoes
    dict(id='boots', slot='shoes', name='Work boots', asset='culturalibre_male_boots', tint='#5a3d24', g=1),
    dict(id='winter_boots', slot='shoes', name='Winter boots', asset='punkduck_winter_boots', tint='#8a7660', g=None),
    dict(id='leather_boots', slot='shoes', name='Leather boots', asset='maciekg_leather_boots', tint='#4a3626', g=None),
    dict(id='ankle_boots', slot='shoes', name='Ankle boots', asset='toigo_ankle_boots_female', tint='#3a2a1e', g=0),
    dict(id='sneakers', slot='shoes', name='Sneakers', asset='culturalibre_sneakers', tint=None, g=None),
    dict(id='runners', slot='shoes', name='Running shoes', asset='punkduck_running_shoes_01', tint=None, g=None),
    dict(id='oxfords', slot='shoes', name='Oxfords', asset='mindfront_shoes_oxford_male', tint='#3a2a1e', g=1),
    # hats
    dict(id='hardhat', slot='hat', name='Hard hat', asset=None, tint='#d98c05', g=None),
    dict(id='beanie', slot='hat', name='Slouchy beanie', asset='elvs_slouchy_beanie1', tint='#3a3d42', g=None),
    dict(id='knit_hat', slot='hat', name='Knit hat', asset='mindfront_knitted_hat_01', tint='#7a3b26', g=None),
    dict(id='cap', slot='hat', name='Cap', asset='mindfront_patrol_cap', tint='#4a4f36', g=None),
    dict(id='newsboy', slot='hat', name='Newsboy cap', asset='jujube_newsboy_cap', tint='#4a4f5c', g=1),
    dict(id='flatcap', slot='hat', name='Flat cap', asset='elvs_male_flat_cap1', tint='#5a5048', g=1),
    # glasses
    dict(id='glasses', slot='glasses', name='Glasses', asset='kwnet_at_optical_glasses', tint=None, g=None),
    dict(id='round', slot='glasses', name='Round glasses', asset='spamrakuen_tbm_glasses_frames_01', tint=None, g=None),
]
# skins: (id, name, MPFB skin) by tone; the creator offers the man's or the woman's by the Gender slider, and the older
# ones past the Age slider's middle
SKINS = [
    dict(id='work_m', name='Weathered, stubble', skin='jartur69_middleage_slavic_male_with_genitals_and_beard', g=1, tone=1),
    dict(id='lt_m_y', name='Light', skin='young_caucasian_male', g=1, tone=1, age=0),
    dict(id='lt_m_m', name='Light', skin='middleage_caucasian_male', g=1, tone=1, age=1),
    dict(id='lt_m_o', name='Light', skin='old_caucasian_male', g=1, tone=1, age=2),
    dict(id='fr_m', name='Freckled', skin='toigo_light_skin_male_freckles', g=1, tone=0),
    dict(id='gi_m', name='Ginger', skin='toigo_light_skin_male_ginger', g=1, tone=0),
    dict(id='md_m_y', name='Medium', skin='young_asian_male', g=1, tone=2, age=0),
    dict(id='md_m_m', name='Medium', skin='middleage_asian_male', g=1, tone=2, age=1),
    dict(id='md_m_o', name='Medium', skin='old_asian_male', g=1, tone=2, age=2),
    dict(id='dk_m_y', name='Dark', skin='young_african_male', g=1, tone=3, age=0),
    dict(id='dk_m_m', name='Dark', skin='middleage_african_male', g=1, tone=3, age=1),
    dict(id='dk_m_o', name='Dark', skin='old_african_male', g=1, tone=3, age=2),
    dict(id='lt_f_y', name='Light', skin='young_caucasian_female', g=0, tone=1, age=0),
    dict(id='lt_f_m', name='Light', skin='middleage_caucasian_female', g=0, tone=1, age=1),
    dict(id='lt_f_o', name='Light', skin='old_caucasian_female', g=0, tone=1, age=2),
    dict(id='fr_f', name='Freckled', skin='toigo_light_skin_female_freckles', g=0, tone=0),
    dict(id='gi_f', name='Ginger', skin='toigo_light_skin_female_ginger', g=0, tone=0),
    dict(id='md_f_y', name='Medium', skin='young_asian_female', g=0, tone=2, age=0),
    dict(id='md_f_m', name='Medium', skin='middleage_asian_female', g=0, tone=2, age=1),
    dict(id='md_f_o', name='Medium', skin='old_asian_female', g=0, tone=2, age=2),
    dict(id='dk_f_y', name='Dark', skin='young_african_female', g=0, tone=3, age=0),
    dict(id='dk_f_m', name='Dark', skin='middleage_african_female', g=0, tone=3, age=1),
    dict(id='dk_f_o', name='Dark', skin='old_african_female', g=0, tone=3, age=2),
]
EYES = ['brown', 'brownlight', 'blue', 'lightblue', 'green', 'bluegreen', 'grey']
# the body's base: a man in his mid-thirties (the site worker's build); every slider is a shape measured against it
BASE = {"gender": 1.0, "age": 0.55, "muscle": 0.6, "weight": 0.55, "proportions": 0.6, "height": 0.5,
        "cupsize": 0.5, "firmness": 0.5, "race": {"asian": 0.0, "caucasian": 1.0, "african": 0.0}}
# shapes (state id -> macro changes, or detail targets); the creator's sliders blend them (js/look.js LOOK_SLIDERS)
MACRO_STATES = {
    'female': {"gender": 0.0},
    'young': {"age": 0.4},
    'old': {"age": 0.85},
    'thin': {"weight": 0.1},
    'heavy': {"weight": 1.0},
    'soft': {"muscle": 0.15},
    'strong': {"muscle": 1.0},
    'short': {"height": 0.0},
    'tall': {"height": 1.0},
    'african': {"race": {"asian": 0.0, "caucasian": 0.0, "african": 1.0}},
    'asian': {"race": {"asian": 1.0, "caucasian": 0.0, "african": 0.0}},
    # measured on the woman: her bust (applied scaled by how female the body is)
    'bust_lo': {"gender": 0.0, "cupsize": 0.1, "_rel": "female"},
    'bust_hi': {"gender": 0.0, "cupsize": 1.0, "_rel": "female"},
}
# face shapes: each a pair of MakeHuman targets (the slider's low and high ends), both sides where a name has l-/r-
DETAIL_STATES = {
    'face_narrow': ['head/head-fat-decr'], 'face_wide': ['head/head-fat-incr'],
    'face_oval': ['head/head-oval'], 'face_square': ['head/head-square'],
    'jaw_narrow': ['chin/chin-width-decr'], 'jaw_wide': ['chin/chin-width-incr'],
    'chin_in': ['chin/chin-prominent-decr'], 'chin_out': ['chin/chin-prominent-incr'],
    'nose_small': ['nose/nose-volume-decr'], 'nose_big': ['nose/nose-volume-incr'],
    'nose_short': ['nose/nose-scale-vert-decr'], 'nose_long': ['nose/nose-scale-vert-incr'],
    'eyes_small': ['eyes/l-eye-scale-decr', 'eyes/r-eye-scale-decr'], 'eyes_big': ['eyes/l-eye-scale-incr', 'eyes/r-eye-scale-incr'],
    'cheek_lo': ['cheek/l-cheek-bones-decr', 'cheek/r-cheek-bones-decr'], 'cheek_hi': ['cheek/l-cheek-bones-incr', 'cheek/r-cheek-bones-incr'],
    'lips_thin': ['mouth/mouth-upperlip-volume-decr', 'mouth/mouth-lowerlip-volume-decr'],
    'lips_full': ['mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr'],
    'ears_small': ['ears/l-ear-scale-decr', 'ears/r-ear-scale-decr'], 'ears_big': ['ears/l-ear-scale-incr', 'ears/r-ear-scale-incr'],
    'neck_thin': ['neck/neck-scale-horiz-decr'], 'neck_thick': ['neck/neck-scale-horiz-incr'],
}
