type Outcomes = { strong_hit: string; weak_hit: string; miss: string };

const entries: [string, Outcomes][] = [
  ['face danger', {
    strong_hit: 'You are successful. Take +1 momentum.',
    weak_hit: 'You succeed, but face a troublesome cost. Choose one: -1 momentum, Endure Harm (1), Endure Stress (1), or -1 supply.',
    miss: 'You fail, or your progress is undermined by a dramatic and costly turn of events. Pay the Price.',
  }],
  ['secure an advantage', {
    strong_hit: 'You gain advantage. Choose one. Take control: Make another move now (not a progress move) and add +1. Prepare to act: Take +2 momentum.',
    weak_hit: 'Your advantage is short-lived. Take +1 momentum.',
    miss: 'You fail or your assumptions betray you. Pay the Price.',
  }],
  ['gather information', {
    strong_hit: 'You discover something helpful and specific. The path forward is made clear. Take +2 momentum.',
    weak_hit: 'The information complicates your quest or introduces a new danger. Take +1 momentum.',
    miss: 'Your investigation unearths a dire threat or reveals an unwelcome truth. Pay the Price.',
  }],
  ['heal', {
    strong_hit: 'Your care is helpful. You may clear the wounded condition. Take or give up to +2 health.',
    weak_hit: 'Your care is helpful. You may clear the wounded condition and take or give up to +2 health, but you must also suffer -1 supply or -1 momentum.',
    miss: 'Your aid is ineffective. Pay the Price.',
  }],
  ['resupply', {
    strong_hit: 'You bolster your resources. Take +2 supply.',
    weak_hit: 'Take up to +2 supply, but suffer -1 momentum for each.',
    miss: 'You find nothing helpful. Pay the Price.',
  }],
  ['make camp', {
    strong_hit: 'Choose two:\n• Recuperate: Take +1 health for you and companions\n• Partake: Suffer -1 supply, take +1 health for you and companions\n• Relax: Take +1 spirit\n• Focus: Take +1 momentum\n• Prepare: Add +1 if you Undertake a Journey',
    weak_hit: 'Choose one:\n• Recuperate: Take +1 health for you and companions\n• Partake: Suffer -1 supply, take +1 health for you and companions\n• Relax: Take +1 spirit\n• Focus: Take +1 momentum\n• Prepare: Add +1 if you Undertake a Journey',
    miss: 'You take no comfort. Pay the Price.',
  }],
  ['undertake a journey', {
    strong_hit: 'You reach a waypoint. Choose one:\n• Make good use of your resources: Mark progress.\n• Move at speed: Mark progress and Take +1 momentum, but suffer -1 supply.',
    weak_hit: 'You reach a waypoint and mark progress, but suffer -1 supply.',
    miss: 'You are waylaid by a perilous event. Pay the Price.',
  }],
  ['reach your destination', {
    strong_hit: 'The situation at your destination favors you. Choose one: Make another move now and add +1; or take +1 momentum.',
    weak_hit: 'You arrive but face an unforeseen hazard or complication.',
    miss: 'You have gone hopelessly astray, your objective is lost, or you were misled about your destination.',
  }],
  ['compel', {
    strong_hit: "They'll do what you want or share what they know. Take +1 momentum. If you use this exchange to Gather Information, make that move now and add +1.",
    weak_hit: "They'll do what you want or share what they know. Take +1 momentum. If you use this exchange to Gather Information, make that move now and add +1. But they ask something of you in return.",
    miss: 'They refuse or make a demand which costs you greatly. Pay the Price.',
  }],
  ['sojourn', {
    strong_hit: 'Choose two:\nClear a Condition:\n• Mend: Clear wounded, take +1 health\n• Hearten: Clear shaken, take +1 spirit\n• Equip: Clear unprepared, take +1 supply\nRecover:\n• Recuperate: Take +2 health\n• Consort: Take +2 spirit\n• Provision: Take +2 supply\n• Plan: Take +2 momentum\nProvide Aid:\n• Take a quest: Swear an Iron Vow (+1)',
    weak_hit: 'Choose one (if you share a bond, choose one more):\nClear a Condition:\n• Mend: Clear wounded, take +1 health\n• Hearten: Clear shaken, take +1 spirit\n• Equip: Clear unprepared, take +1 supply\nRecover:\n• Recuperate: Take +2 health\n• Consort: Take +2 spirit\n• Provision: Take +2 supply\n• Plan: Take +2 momentum\nProvide Aid:\n• Take a quest: Swear an Iron Vow (+1)',
    miss: 'You find no help here. Pay the Price.',
  }],
  ['draw the circle', {
    strong_hit: 'Take +1 momentum. You may also choose up to two boasts and take +1 momentum for each.',
    weak_hit: 'You may choose one boast in exchange for +1 momentum.',
    miss: 'You begin the duel at a disadvantage. Your foe has initiative. Pay the Price.',
  }],
  ['forge a bond', {
    strong_hit: 'Mark the bond and a tick on your bond track. Choose one: +1 spirit or +2 momentum.',
    weak_hit: 'They ask something more of you first. Do it (or Swear an Iron Vow), then mark the bond.',
    miss: 'They reject you. Pay the Price.',
  }],
  ['test your bond', {
    strong_hit: 'This test has strengthened your bond. Choose one: +1 spirit or +2 momentum.',
    weak_hit: 'Your bond is fragile. Prove your loyalty or clear the bond and Pay the Price.',
    miss: 'Clear the bond and Pay the Price.',
  }],
  ['swear an iron vow', {
    strong_hit: 'You are emboldened and it is clear what you must do next. Take +2 momentum.',
    weak_hit: 'You are determined but begin your quest with more questions than answers. Take +1 momentum.',
    miss: 'You face a significant obstacle before you can begin your quest. Choose: press on (-2 momentum) or give up (Forsake Your Vow).',
  }],
  ['fulfill your vow', {
    strong_hit: 'Your quest is complete. Mark experience per rank.',
    weak_hit: 'There is more to be done or you realize the truth of your quest. Mark reduced experience. You may Swear an Iron Vow to set things right (+1).',
    miss: 'Your quest is undone. Choose: recommit (clear progress, raise rank) or give up (Forsake Your Vow).',
  }],
  ['enter the fray', {
    strong_hit: 'Take +2 momentum. You have initiative.',
    weak_hit: 'Choose one: Take +2 momentum; or take initiative.',
    miss: 'Combat begins with you at a disadvantage. Pay the Price. Your foe has initiative.',
  }],
  ['strike', {
    strong_hit: 'Inflict +1 harm. You retain initiative.',
    weak_hit: 'Inflict your harm and lose initiative.',
    miss: 'Your attack fails and you must Pay the Price. Your foe has initiative.',
  }],
  ['clash', {
    strong_hit: 'Inflict your harm and choose one: +1 momentum or +1 harm. You have initiative.',
    weak_hit: 'Inflict your harm, but then Pay the Price. Your foe has initiative.',
    miss: 'You are outmatched and must Pay the Price. Your foe has initiative.',
  }],
  ['end the fight', {
    strong_hit: 'This foe is no longer in the fight. They are killed, flee, or surrender as appropriate.',
    weak_hit: 'This foe is no longer in the fight. They are killed, flee, or surrender as appropriate. But you must also choose a cost: Endure Harm, Endure Stress, a new danger appears, collateral damage, an objective falls out of reach, or you are marked for vengeance.',
    miss: 'You have lost this fight. Pay the Price.',
  }],
  ['battle', {
    strong_hit: 'You achieve your objective unconditionally. Take +2 momentum.',
    weak_hit: 'You achieve your objective, but not without cost. Pay the Price.',
    miss: 'You are defeated and the objective is lost to you. Pay the Price.',
  }],
  ['endure harm', {
    strong_hit: 'Choose one:\n• Shake it off: If your health is greater than 0, suffer -1 momentum in exchange for +1 health.\n• Embrace the pain: Take +1 momentum.',
    weak_hit: 'You press on.',
    miss: 'Suffer -1 momentum. If you are at 0 health, you must mark wounded or maimed (if currently unmarked) or roll on the following table: 1–10 The harm is mortal, Face Death. 11–20 You are dying, Heal within an hour or two or Face Death. 21–35 You are unconscious and out of action. 36–50 You are reeling, any vigorous activity before resting means roll on this table again. 51–100 You are battered but still standing.',
  }],
  ['face death', {
    strong_hit: 'Death rejects you. You are cast back into the mortal world.',
    weak_hit: 'Choose one. You die, but not before making a noble sacrifice. Or: Death desires something of you in exchange for your life. Swear an Iron Vow (formidable or extreme) to complete that quest. If you fail to score a hit or refuse, you are dead. Otherwise, you return and are now cursed.',
    miss: 'You are dead.',
  }],
  ['endure stress', {
    strong_hit: 'Choose one:\n• Shake it off: If your spirit is greater than 0, suffer -1 momentum in exchange for +1 spirit.\n• Embrace the darkness: Take +1 momentum.',
    weak_hit: 'You press on.',
    miss: 'Suffer -1 momentum. If you are at 0 spirit, you must mark shaken or corrupted (if currently unmarked) or roll on the following table: 1–10 You are overwhelmed, Face Desolation. 11–25 You give up, Forsake Your Vow. 26–50 You give in to a fear or compulsion and act against your better instincts. 51–100 You persevere.',
  }],
  ['face desolation', {
    strong_hit: 'You resist and press on.',
    weak_hit: 'Choose one. Your spirit or sanity breaks, but not before you make a noble sacrifice. Or: You see a vision of a dreaded event coming to pass. Swear an Iron Vow (formidable or extreme) to prevent it. If you fail to score a hit or refuse, you are lost. Otherwise, you return to your senses and are now tormented.',
    miss: 'You succumb to despair or horror and are lost.',
  }],
  ['write your epilogue', {
    strong_hit: 'Things come to pass as you hoped.',
    weak_hit: 'Your life takes an unexpected turn, but not necessarily for the worse.',
    miss: 'Your fears are realized.',
  }],
  ['turn the tide', {
    strong_hit: 'The move you made succeeds with the +1 bonus. Take +1 momentum.',
    weak_hit: 'The move you made succeeds with the +1 bonus. Take +1 momentum.',
    miss: 'You fail to score a hit. You must suffer a dire outcome. Pay the Price.',
  }],
  ['companion endure harm', {
    strong_hit: 'Your companion rallies. Give them +1 health.',
    weak_hit: 'Your companion is battered. If their health is 0, they cannot assist you until they gain at least +1 health.',
    miss: 'Suffer -1 momentum. If your companion\'s health is 0, they are gravely wounded and out of action. Without aid, they die in an hour or two. If you roll a miss with a 1 on your action die and your companion\'s health is 0, they are now dead.',
  }],
  ['delve the depths', {
    strong_hit: 'You delve deeper. Mark progress and Find an Opportunity.',
    weak_hit: 'You delve deeper. Mark progress, but also Reveal a Danger.',
    miss: 'Reveal a Danger.',
  }],
  ['check your gear', {
    strong_hit: 'You have it. Take +1 momentum.',
    weak_hit: 'You have it, but your supply is diminished. Suffer -1 supply.',
    miss: 'You don\'t have it and the situation grows more perilous. Pay the Price.',
  }],
  ['locate your objective', {
    strong_hit: 'You locate your objective and the situation favors you. Choose one: Make another move now and add +1; or take +1 momentum.',
    weak_hit: 'You locate your objective but face an unforeseen hazard or complication.',
    miss: 'Your objective falls out of reach, you have been misled, or the site holds unexpected depths. Clear all but one filled progress and raise rank by one.',
  }],
  ['escape the depths', {
    strong_hit: 'You make your way safely out of the site. Take +1 momentum.',
    weak_hit: 'You find your way out, but this place exacts its price. Choose one: delayed/resource cost, harmed, disheartened, or a companion is left behind.',
    miss: 'A dire threat or obstacle stands in your way. Reveal a Danger. If you survive, you may attempt another way out.',
  }],
  ['learn from your failures', {
    strong_hit: 'You learn from your mistakes. Take 3 experience and clear all progress.',
    weak_hit: 'You learn from your mistakes. Take 2 experience and clear all progress.',
    miss: 'You\'ve learned the wrong lessons. Take 1 experience and clear all progress.',
  }],
  ['wield a rarity', {
    strong_hit: 'The rarity aids your action. Take the move result as normal with the rarity die.',
    weak_hit: 'The rarity aids your action, but at a cost. Take the move result as normal with the rarity die.',
    miss: 'The rarity fails you. Resolve the move as normal.',
  }],
];

export const MOVE_OUTCOMES = new Map<string, Outcomes>(entries);
