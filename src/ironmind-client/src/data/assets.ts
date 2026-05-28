export interface AssetDef {
  name: string;
  category: string;
  flavor?: string;
  abilities: string[];
}

export const ASSETS: AssetDef[] = [
  // ── Ritual ────────────────────────────────────────────────────
  {
    name: 'Augur',
    category: 'Ritual',
    abilities: [
      'When you summon a murder of crows and ask a single question, roll +wits. On a strong hit, you interpret their calls as a helpful omen. Envision the response (Ask the Oracle if unsure) and take +2 momentum. On a weak hit, the crows ignore your question and offer a clue to an unrelated problem or opportunity in this area. Envision what you learn (Ask the Oracle if unsure), and take +1 momentum.',
      'As above, and the crows will also help guide you on the proper path. On a hit, add +1 on the next segment when you Undertake a Journey.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Bind',
    category: 'Ritual',
    abilities: [
      'When you wear an animal pelt and dance in moonlight, roll +wits. On a hit, you or an ally may wear the pelt and add +1 when making moves with the related stat (wolf-edge; bear-iron; deer-heart; fox-shadow; boar-wits). If the wearer rolls a 1 on their action die while making a move using the pelt, the magic is spent. On a weak hit, as above, but the wilds call as you dance; Endure Stress (2 stress).',
      'As above, and you may instead perform this ritual wearing the pelt of a beast. When you do, name the related stat and add +2 instead of +1.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Communion',
    category: 'Ritual',
    abilities: [
      'When you surround the remains of a recently deceased intelligent creature with lit candles, and summon its spirit, roll +heart. Add +1 if you share a bond. On a hit, the spirit appears and you may converse for a few minutes. Make moves as appropriate (add +1). On a weak hit, the spirit also delivers troubling news unrelated to your purpose; envision what it tells you (Ask the Oracle if unsure) and Endure Stress (1 stress).',
      'As above, and you may also commune with the long-dead.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Divination',
    category: 'Ritual',
    abilities: [
      'When you take a drop of blood from a willing subject (not yourself) and cast the rune-carved stones, roll +heart. On a hit, you may Gather Information about that person and people close to them (including insight you and the subject have no knowledge of) by reading the runes. When you do, add +1. On a weak hit, the answers are revealed only with extra time and focus; suffer -2 momentum.',
      'As above, and your divination can also reveal information about this person\'s future.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Keen',
    category: 'Ritual',
    abilities: [
      'When you hold a weapon and sing a keen for those it has killed, roll +heart. On a strong hit, the wielder inflicts +1 harm when they Strike or Clash. If they roll a 1 on their action die when making a move to inflict harm, the magic is spent. On a weak hit, as above, but the voices of those who were slain join in your song; Endure Stress (2 stress).',
      'As above, and the wielder may also (one time only) add +1 and take +2 momentum on a hit when they Draw the Circle, Enter the Fray, or Battle.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Scry',
    category: 'Ritual',
    abilities: [
      'When you look into flames to study a remote person or location, roll +shadow. You or someone with you must have knowledge of the target. On a strong hit, you may Gather Information through observation using +shadow or +wits. On a weak hit, as above, but the flames are hungry; choose one: Blood (Endure Harm 2 harm), A precious thing (Endure Stress 2 stress), or Provisions (suffer -2 supply).',
      'As above, and you may study a past event.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Shadow-Walk',
    category: 'Ritual',
    abilities: [
      'When you cloak yourself with the gossamer veil of the shadow realms, roll +shadow. On a hit, take +1 momentum. Then, reroll any dice (one time only) when you make a move by ambushing, hiding, sneaking, or observing from concealment. On a weak hit, the shadows lead you astray; you must first Face Danger to find your way.',
      'As above, and you may also travel along the hidden paths of the shadow realms and can Undertake a Journey using +shadow. When you do, Endure Stress (1 stress). On a strong hit, mark one extra unit of progress.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Sway',
    category: 'Ritual',
    abilities: [
      'When you speak a person\'s name three times to the night wind, roll +wits. On a hit, the wind whispers of this person\'s need. Envision what you hear (Ask the Oracle if unsure). If you use this information or fulfill this need when you Compel them, you may reroll any dice (one time only). On a weak hit, this person\'s need creates a troubling dilemma or complication; Endure Stress (1 stress).',
      'As above, and if you roll a strong hit when you Compel, you may also reroll any dice (one time only) when you Gather Information from this person.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Totem',
    category: 'Ritual',
    abilities: [
      'When you hold a totem of your animal companion, and focus on it, roll +heart. On a strong hit, you are bound together. Add +1 and take +1 momentum on a hit when you use a companion ability. If you roll a 1 on your action die when using a companion ability, the magic is spent. On a weak hit, as above, but creating this connection is unsettling; Endure Stress (1 stress).',
      'As above, and you may also perceive the world through your companion\'s senses while you make moves aided by them (even when you are apart).',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Visage',
    category: 'Ritual',
    abilities: [
      'When you paint yourself in blood and ash, roll +wits. On a strong hit, you may add +2 and take +1 momentum on a hit when you Secure an Advantage or Compel using fear or intimidation. If you roll a 1 on your action die when making a move aided by your visage, the magic is spent. On a weak hit, as above, but the blood must be your own; Endure Harm (2 harm).',
      'As above, and you may also add +1 when you Strike, Clash, or Battle.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Ward',
    category: 'Ritual',
    abilities: [
      'When you walk a wide circle, sprinkling the ground with salt, roll +wits. On a strong hit, choose two. On a weak hit, choose one: Take +1 momentum when anything crosses the boundary; Inflict 1 harm on anything or anyone crossing the boundary; Your ward is "likely" (Ask the Oracle) to trap an intruder within its boundary.',
      'As above, and improve the effect of your ward (+2 momentum, 2 harm, and "almost certain").',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Awakening',
    category: 'Ritual',
    abilities: [
      'When you create a simulacrum, envision your process and materials. Then, roll +heart. On a strong hit, your creation is given unnatural life. If you make a move using the simulacrum to assault or overcome an obstacle through strength or intimidation, add +2. It has 3 health and suffers harm as appropriate, but is not a companion and may not be healed. At 0 health, it is dead. On a weak hit, as above, but if you roll a 1 on your action die when aided by your simulacrum, it will betray you or turn on you (as at least a formidable foe).',
      'Your simulacrum has 6 health.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Talisman',
    category: 'Ritual',
    abilities: [
      'When you fashion a charm, envision it and name the specific person or creature it protects against. Then roll +wits. On a strong hit, when the wearer opposes the target through a move, add +2. If a 1 is rolled on the action die while making a move using the charm, the magic is spent. On a weak hit, the wearer adds +1 instead of +2.',
      'As above, and you may instead fashion a charm which aids the wearer against all supernatural threats, such as mystic rituals or horrors.',
      'When you perform this ritual, add +1 and take +1 momentum on a hit.',
    ],
  },

  // ── Companion ─────────────────────────────────────────────────
  {
    name: 'Hawk',
    category: 'Companion',
    flavor: 'Your hawk can aid you when it is aloft.',
    abilities: [
      'Far-seeing: When you Undertake a Journey, or when you Resupply by hunting for small game, add +1.',
      'Fierce: When you Secure an Advantage +edge using your hawk to harass and distract your foes, add +1 and take +1 momentum on a hit.',
      'Vigilant: When you Face Danger +wits to detect an approaching threat, or when you Enter the Fray +wits against an ambush, add +2.',
    ],
  },
  {
    name: 'Horse',
    category: 'Companion',
    flavor: 'You and your horse ride as one.',
    abilities: [
      'Swift: When you Face Danger +edge using your horse\'s speed and grace, or when you Undertake a Journey, add +1.',
      'Fearless: When you Enter the Fray or Secure an Advantage +heart by charging into combat, add +1 and take +1 momentum on a hit.',
      'Mighty: When you Strike or Clash at close range while mounted, add +1 and inflict +1 harm on a hit.',
    ],
  },
  {
    name: 'Hound',
    category: 'Companion',
    flavor: 'Your hound is your steadfast companion.',
    abilities: [
      'Sharp: When you Gather Information using your hound\'s keen senses to track your quarry or investigate a scene, add +1 and take +1 momentum on a hit.',
      'Ferocious: When you Strike or Clash alongside your hound and score a hit, inflict +1 harm or take +1 momentum.',
      'Loyal: When you Endure Stress in the company of your hound, add +1.',
    ],
  },
  {
    name: 'Raven',
    category: 'Companion',
    flavor: 'Your raven heeds your call.',
    abilities: [
      'Sly: When you Secure an Advantage or Face Danger using your raven to perform trickery (such as creating a distraction or stealing a small object), add +1 and take +1 momentum on a hit.',
      'Knowing: When you Face Death, add +2.',
      'Diligent: When your raven carries messages for you, you may Secure an Advantage, Gather Information, or Compel from a distance.',
    ],
  },
  {
    name: 'Young Wyvern',
    category: 'Companion',
    flavor: 'Your wyvern won\'t devour you. For now.',
    abilities: [
      'Insatiable: When you Undertake a Journey and score a hit, you may suffer -1 supply in exchange for +1 momentum.',
      'Indomitable: When you make the Companion Endure Harm move for your wyvern, add +2 and take +1 momentum on a hit.',
      'Savage: When you Strike by summoning your wyvern to attack, roll +heart. Your wyvern inflicts 3 harm on a hit.',
    ],
  },
  {
    name: 'Kindred',
    category: 'Companion',
    flavor: 'Your friend stands by you.',
    abilities: [
      'Skilled: When you make a move outside of combat (not a progress move) aided by your companion\'s expertise, add +1.',
      'Shield-Kin: When you Clash or Battle alongside your companion, or when you Face Danger against an attack by standing together, add +1.',
      'Bonded: Once you Forge a Bond with your companion, add +1 when you Face Desolation in their presence.',
    ],
  },

  // ── Combat Talent ─────────────────────────────────────────────
  {
    name: 'Shield Bearer',
    category: 'Combat Talent',
    flavor: 'When you wield a shield...',
    abilities: [
      'When you Face Danger using your shield as cover, add +1. When you Clash in close quarters, take +1 momentum on a strong hit.',
      'When you bear a shield painted with a meaningful symbol, and you Endure Stress as you face off against a fearsome foe, add +1 and take +1 momentum on a hit.',
      'When forced to Endure Harm in a fight, you may instead sacrifice your shield and ignore all harm. If you do, your shield is destroyed or will require extensive repair; suffer -2 momentum.',
    ],
  },
  {
    name: 'Long Arm',
    category: 'Combat Talent',
    flavor: 'When you wield a staff...',
    abilities: [
      'In your hands, a humble staff is a deadly weapon. You may inflict 2 harm (instead of 1).',
      'When you Strike or Clash, you may roll +edge (instead of +iron). When you do, inflict 1 less harm in exchange for +1 momentum on a hit.',
      'When you Secure an Advantage using your staff to disarm, trip, shove, or stun your foe, you may roll +edge (instead of +iron) and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Ironclad',
    category: 'Combat Talent',
    flavor: 'When you wear armor...',
    abilities: [
      'Given a few minutes, you may ready your armor. When lightly armored: Add +1 when you Endure Harm in a fight. When geared for war: Mark encumbered, and add +2 when you Endure Harm in a fight.',
      'Your well-designed armor lets you take the blow. When you are geared for war, add +1 if you Clash.',
      'Your armor marks you as a hardened warrior. Add +1 when you Compel if your strength-of-arms is a factor.',
    ],
  },
  {
    name: 'Duelist',
    category: 'Combat Talent',
    flavor: 'When you wield a bladed weapon in each hand...',
    abilities: [
      'When you Clash or Strike, you may add +2. If you do (decide before rolling), inflict +1 harm on a strong hit and count a weak hit as a miss.',
      'Once per fight, when you Secure an Advantage +edge by making a bold display of your combat prowess, you may reroll any dice.',
      'When you Draw the Circle, choose one (before rolling): Add +2, or Take +2 momentum on a hit.',
    ],
  },
  {
    name: 'Skirmisher',
    category: 'Combat Talent',
    flavor: 'When you wield a spear...',
    abilities: [
      'When you Face Danger by holding a foe at bay using your spear\'s reach, roll +iron or +edge (your choice). If you score a strong hit, take your bonus: Iron — Strike now, and add +1; Edge — Take +1 momentum.',
      'When you Strike or Clash in close combat and score a strong hit, you may drive your spear home and inflict +2 harm. If the fight continues, Face Danger +iron to retrieve your spear before using it again.',
      'When you Secure an Advantage by bracing your spear against a charging foe, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Sunderer',
    category: 'Combat Talent',
    flavor: 'When you wield an axe...',
    abilities: [
      'When you Strike or Clash in close quarters, you may suffer -1 momentum and inflict +1 harm on a hit (decide before rolling).',
      'When you have your axe in hand, and use the promise of violence to Compel or Secure an Advantage, add +1.',
      'When you make a tribute to a fallen foe (formidable or greater) by carving a rune in the haft of your axe, roll +heart. On a strong hit, inflict +1d6 harm (one time only) when you Strike or Clash. On a weak hit, as above, but this death weighs on you; Endure Stress (2 stress).',
    ],
  },
  {
    name: 'Swordmaster',
    category: 'Combat Talent',
    flavor: 'When you wield a sword...',
    abilities: [
      'When you Strike or Clash and burn momentum to improve your result, inflict +2 harm.',
      'When you Clash and score a strong hit, you may add +1 if you immediately follow with a Strike.',
      'When you Swear an Iron Vow by kneeling and grasping your sword\'s blade, add +1 and take +1 momentum on a hit. If you let the edge draw blood from your hands, Endure Harm (1 harm) in exchange for an additional +1 momentum on a hit.',
    ],
  },
  {
    name: 'Archer',
    category: 'Combat Talent',
    flavor: 'When you wield a bow...',
    abilities: [
      'When you Secure an Advantage +wits by taking a moment to aim, envision where you intend to land your shot. Then, add +1 and take +1 momentum on a hit.',
      'Once per fight, when you Strike or Clash, you may take extra shots and suffer -1 supply. When you do, reroll any dice. On a hit, inflict +2 harm and take +1 momentum.',
      'When you Resupply by hunting, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Brawler',
    category: 'Combat Talent',
    flavor: 'When you are unarmed or fighting with a non-deadly weapon...',
    abilities: [
      'When you Secure an Advantage +iron by engaging in close-quarters brawling (such as hitting, tripping, or smashing), and score a hit, you may also inflict 1 harm.',
      'When you Strike or Clash, you may inflict 2 harm (instead of 1) if you suffer -1 momentum (decide before rolling).',
      'When you Face Danger or Clash against a brawling attack (such as punches, kicks, slams, trips, or grapples), add +1.',
    ],
  },
  {
    name: 'Cutthroat',
    category: 'Combat Talent',
    flavor: 'When you wield a dagger or knife...',
    abilities: [
      'When you are in position to Strike at an unsuspecting foe, choose one (before rolling): Add +2 and take +1 momentum on a hit, or Inflict +2 harm on a hit.',
      'When you Compel someone at the point of your blade, or when you rely on your blade to Face Danger, add +1.',
      'Once per fight, when you Secure an Advantage +shadow by performing a feint or misdirection, reroll any dice and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Thunder Bringer',
    category: 'Combat Talent',
    flavor: 'When you wield a mighty hammer...',
    abilities: [
      'When you Face Danger, Secure an Advantage, or Compel by hitting or breaking an inanimate object, add +1 and take +1 momentum on a hit.',
      'When you Strike a foe and score a strong hit, take +1 momentum as you also knock them back, stun them, or put them off-balance.',
      'When you Turn the Tide to Strike with all the power you can muster, you may reroll any dice. If you do (decide before making your first roll), inflict +1 harm on a strong hit, but count a weak hit as a miss.',
    ],
  },

  // ── Path ──────────────────────────────────────────────────────
  {
    name: 'Banner-Sworn',
    category: 'Path',
    flavor: 'When you mark a bond with a leader or faction...',
    abilities: [
      'When you Sojourn or Make Camp in the company of your banner-kin, add +1 and take +1 momentum on a hit.',
      'When you Swear an Iron Vow to serve your leader or faction on a mission, you may reroll any dice. When you Fulfill Your Vow and mark experience, take +1 experience.',
      'When you Enter the Fray bearing your banner, add +1 and take +1 momentum on a hit. When you burn momentum while carrying your banner in combat, take +1 momentum after you reset.',
    ],
  },
  {
    name: 'Battle-Scarred',
    category: 'Path',
    flavor: 'When you are maimed...',
    abilities: [
      'You focus your energies. Reduce your edge or iron stat by 1 and add up to +2 to wits or heart, or +1 to each (neither stat should exceed +4).',
      'You overcome your limitations. Reduce your maximum health or spirit by 1 and ignore the max momentum penalty for being maimed.',
      'You have stared down death before. When you are reduced to 0 health, take +1 momentum. When you Face Death, add +1.',
    ],
  },
  {
    name: 'Blade-Bound',
    category: 'Path',
    flavor: 'When you mark a bond with a kin-blade, a sentient weapon imbued with the spirit of your ancestor...',
    abilities: [
      'When you Enter the Fray or Draw the Circle, take +1 momentum on a hit.',
      'When you Gather Information and fail to score a strong hit, you may listen to the whispers of your kin-blade for guidance and reroll any dice. If you do, Endure Stress (2 stress).',
      'When you inflict harm with your weapon, you may inflict +2 harm. If you do, Endure Stress (2 stress).',
    ],
  },
  {
    name: 'Devotant',
    category: 'Path',
    flavor: 'When you mark a bond with your god...',
    abilities: [
      'When you say your daily prayers, you may Secure an Advantage by asking your god to grant a blessing. If you do, roll +your god\'s stat. On a hit, take +1 momentum.',
      'When you Swear an Iron Vow to serve your god on a divine quest, you may roll +your god\'s stat and reroll any dice. When you Fulfill Your Vow and mark experience, take +1 experience.',
      'When you Sojourn, and spread the word of your god, you may roll +your god\'s stat. Then, take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Masked',
    category: 'Path',
    flavor: 'When you mark a bond with elves, and are gifted a mask of precious elderwood...',
    abilities: [
      'Choose your mask\'s material: Thunderwood (Edge/Health), Bloodwood (Iron/Health), Ghostwood (Shadow/Spirit), or Whisperwood (Wits/Spirit). When you wear the mask and make a move which uses its stat, add +1. If you roll a 10 on either challenge die, suffer -1 to the associated track.',
      'As above, and you may instead add +2 and suffer -2 (decide before rolling).',
      'When you Face Death or Face Desolation while wearing the mask, you may roll +its stat (instead of +heart).',
    ],
  },
  {
    name: 'Ritualist',
    category: 'Path',
    flavor: 'When you Fulfill Your Vow (formidable or greater) in service to an elder mystic, and Forge a Bond to train with them...',
    abilities: [
      'When you Secure an Advantage to ready yourself for a ritual, envision how you prepare. Then, add +1 and take +1 momentum on a hit.',
      'When you perform a ritual, you may choose one and add +1 (decide before rolling): Suffer -1 supply, or Endure Harm (1 harm).',
      'When you tattoo the essence of a new ritual onto your skin, you may obtain and upgrade that ritual asset for 1 less experience.',
    ],
  },
  {
    name: 'Shadow-Kin',
    category: 'Path',
    flavor: 'When you are corrupted...',
    abilities: [
      'You harden your heart. Reduce your heart stat by 1 and add up to +2 to shadow (your shadow should not exceed +4).',
      'You are attuned to the realms of shadow. When you perform a ritual, add +1.',
      'You know the sly ways of death. When you Face Death, you may roll +shadow instead of +heart. You may also suffer -1 momentum and add +1 (decide before rolling).',
    ],
  },
  {
    name: 'Sighted',
    category: 'Path',
    abilities: [
      'When you Face Danger or Gather Information to identify or detect mystic forces, add +1 and take +1 momentum on a hit.',
      'When you Compel, Forge a Bond, or Test a Bond with a fellow mystic or mystical being, add +1 and take +1 momentum on a hit.',
      'When you Secure an Advantage by studying someone or something in a charged situation, add +1 and take +1 momentum on a hit. When you pierce the veil to explore deeper truths (decide before rolling), you may also reroll any dice; if you do, you must count a weak hit as a miss.',
    ],
  },
  {
    name: 'Slayer',
    category: 'Path',
    abilities: [
      'When you Gather Information by tracking a beast, or when you Secure an Advantage by readying yourself for a fight against a beast, add +1 and take +1 momentum on a hit.',
      'When you Swear an Iron Vow to kill a horror or beast, you may reroll any dice. When you Fulfill Your Vow and mark experience, take +1 experience.',
      'When you slay a horror or beast (at least formidable), you may take a trophy and choose one: Power a ritual — When you or an ally make a ritual move, reroll any dice (one time only); or Prove your worth — When you Sojourn, reroll any dice (one time only).',
    ],
  },
  {
    name: 'Storyweaver',
    category: 'Path',
    abilities: [
      'When you Secure an Advantage, Compel, or Forge a Bond by sharing an inspiring or enlightening song, poem, or tale, envision the story you tell. Then, add +1 and take +1 momentum on a hit.',
      'When you Make Camp and choose the option to relax, you may share a story with your allies or compose a new story if alone. If you do, envision the story you tell and take +1 spirit or +1 momentum. Any allies who choose to relax in your company may also take +1 spirit or +1 momentum.',
      'When you Sojourn within a community with which you share a bond, add +2 instead of +1.',
    ],
  },
  {
    name: 'Herbalist',
    category: 'Path',
    abilities: [
      'When you attempt to Heal using herbal remedies, and you have at least +1 supply, you may choose one (decide before rolling): Add +2, or On a hit, take or give an additional +1 health.',
      'When you Heal a companion, ally, or other character, and you score a hit, take +1 spirit or +1 momentum.',
      'When you Make Camp and choose the option to partake, you can use your supplies to create a restorative meal. If you do, you and your companions may take +1 health. Any allies who choose to partake may also take +1 health.',
    ],
  },
  {
    name: 'Honorbound',
    category: 'Path',
    abilities: [
      'When you Turn the Tide, envision how your vows give you strength in this moment. Then, add +2 (instead of +1) when you make your move.',
      'When you Secure an Advantage or Compel by telling a hard truth, add +1 and take +1 momentum on a hit. On a weak hit or miss, envision how this truth complicates your current situation.',
      'When you Fulfill Your Vow and score a weak hit or miss, you may reroll any dice as you Swear an Iron Vow to set things right. On a hit, take +2 momentum.',
    ],
  },
  {
    name: 'Loyalist',
    category: 'Path',
    abilities: [
      'When you Aid your Ally, add +1 and take +1 momentum on a hit. This is in addition to the benefits taken by your ally.',
      'When an ally makes the Endure Stress move in your company, they add +1 and you take +1 momentum on a hit.',
      'When you stand with your ally as they make a progress move, envision how you support them. Then, roll one challenge die. On a 1–9, your ally may replace one of their challenge dice with yours. On a 10, envision how you inadvertently undermine their action; your ally must replace their lowest challenge die with yours.',
    ],
  },
  {
    name: 'Trickster',
    category: 'Path',
    abilities: [
      'When you Face Danger, Secure an Advantage, or Compel by lying, bluffing, stealing, or cheating, add +1.',
      'When you Gather Information by investigating a devious scheme, you may roll +shadow instead of +wits. If you do, take +2 momentum on a hit.',
      'When you confess a lie as you Forge a Bond, you risk rejection for the chance of a stronger bond. On a strong hit, take +1 momentum and mark one more tick. A weak hit counts as a miss.',
    ],
  },
  {
    name: 'Wayfinder',
    category: 'Path',
    abilities: [
      'When you Undertake a Journey and burn momentum to improve your result, envision how you reorient yourself. Then, take +2 momentum after you reset.',
      'When you Secure an Advantage or Gather Information by carefully surveying the landscape or scouting ahead, add +1 and take +1 momentum on a hit.',
      'When you Swear an Iron Vow to safely guide someone on a perilous journey, you may reroll any dice. When you Fulfill Your Vow and mark experience, take +1 experience.',
    ],
  },
  {
    name: 'Wildblood',
    category: 'Path',
    abilities: [
      'When you Face Danger, Secure an Advantage, or Gather Information using your knowledge of tracking, woodcraft, or woodland creatures, add +1.',
      'When you Face Danger or Secure an Advantage by hiding or sneaking in the forest, add +1 and take +1 momentum on a hit.',
      'When you Make Camp in the forest, you may roll +wits instead of +supply; if you do, you and your allies each choose 1 more on a hit.',
    ],
  },
  {
    name: 'Weaponmaster',
    category: 'Path',
    flavor: 'When you Fulfill Your Vow (formidable or greater) in service to a seasoned warrior, and Forge a Bond to train with them...',
    abilities: [
      'When you Secure an Advantage by sizing up your foe in a fight, or in a charged situation which may lead to a fight, add +1 and take +1 momentum on a hit.',
      'When you study or train in a new weapon or technique, you may obtain and upgrade that combat talent for 1 less experience.',
      'When you Turn the Tide with a sudden change of weapon or technique, and your next move is a Strike, you may add +1 and inflict +2 harm on a strong hit.',
    ],
  },
  {
    name: 'Wright',
    category: 'Path',
    abilities: [
      'When you Secure an Advantage by crafting a useful item, or when you Face Danger to create or repair an item in a perilous situation, add +1 and take +1 momentum on a hit.',
      'As above, and you may suffer -1 supply (after you roll) to add an additional +1.',
      'When you give the item you create as a gift to commemorate an important event or relationship, you may (one time only) reroll any dice when you Compel, Forge a Bond, or Test a Bond.',
    ],
  },
  {
    name: 'Veteran',
    category: 'Path',
    abilities: [
      'When you burn momentum to improve your result in combat, envision how your hard-won fighting experience gives you advantage in this moment. Then, take +1 momentum after you reset.',
      'When you Swear an Iron Vow to someone who fought beside you, or Forge a Bond with them, add +2 and take +2 momentum on a hit.',
      'When you Resupply by looting the dead in a field of battle, add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Outcast',
    category: 'Path',
    abilities: [
      'When your supply is reduced to 0, suffer any remaining -supply as -momentum. Then, roll +wits. On a strong hit, you manage to scrape by and take +1 supply. On a weak hit, you may suffer -2 momentum in exchange for +1 supply. On a miss, you are Out of Supply.',
      'When you Sojourn, you may reroll any dice. If you do (decide before your first roll), your needs are few but your isolation sets you apart from others. A strong hit counts as a weak hit.',
      'When you Reach Your Destination and roll a strong hit, you recall or recognize something helpful about this place. Envision what it is, and take +2 momentum.',
    ],
  },
  {
    name: 'Pretender',
    category: 'Path',
    abilities: [
      'When you establish a false identity, roll +shadow. On a strong hit, you may leverage this identity and make moves to deceive or influence others. When you do, add +2. If you roll a 1 on your action die when using your false identity, someone doubts you. Make appropriate moves to reassure them or prevent them from revealing the truth. On a weak hit, add +1 instead of +2.',
      'As above, and you may roll +shadow instead of +heart when you Sojourn using your false identity. If you do, take +1 momentum on a hit.',
      'When you Secure an Advantage by revealing your true identity in a dramatic moment, reroll any dice.',
    ],
  },
  {
    name: 'Revenant',
    category: 'Path',
    flavor: 'Once you Face Death and return to the world of the living...',
    abilities: [
      'When you are at 0 health, and Endure Harm or Face Death, add +1. If you then burn momentum to improve your result, envision what bond or vow binds you to this world, and take +2 momentum after you reset.',
      'When you make a move to investigate, oppose, or interact with a horror, spirit, or other undead being, add +1.',
      'When you bring death to your foe to End the Fight, you may burn momentum to cancel one (not both) of the challenge dice if your momentum is greater than the value of that die. If you do, Endure Stress (2 stress).',
    ],
  },
  {
    name: 'Rider',
    category: 'Path',
    flavor: 'If you are with your horse companion...',
    abilities: [
      'When you Heal your horse, or when you Face Danger to calm or encourage it, add +1 and take +1 momentum on a hit.',
      'When you Undertake a Journey, and your action score is equal to one or both challenge dice, you may push your horse harder and add +1. If you do, make the Companion Endure Harm move (1 harm).',
      'When you Secure an Advantage +wits by sizing up a perilous situation from the saddle, you are one with your horse\'s instincts. Add +1 and take +1 momentum on a hit.',
    ],
  },
  {
    name: 'Waterborn',
    category: 'Path',
    abilities: [
      'When you Face Danger, Gather Information, or Secure an Advantage related to your knowledge of watercraft, water travel, or aquatic environments or creatures, add +1 and take +1 momentum on a hit.',
      'When you Undertake a Journey by boat or ship, add +1. On a strong hit, also choose one: The wind is at your back (mark one extra unit of progress), Find safe anchor (Make Camp now and reroll any dice), or Reap the bounty (Resupply now and reroll any dice).',
      'When you Enter the Fray aboard a boat or ship, reroll any dice.',
    ],
  },
];

ASSETS.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

export const ASSET_MAP = new Map(ASSETS.map(a => [a.name, a]));

export const ASSET_CATEGORIES = [...new Set(ASSETS.map(a => a.category))];
