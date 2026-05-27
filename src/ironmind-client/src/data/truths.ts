export interface TruthOption {
  label: string;
  description: string;
  questStarter?: string;
}

export interface TruthCategory {
  id: string;
  name: string;
  options: [TruthOption, TruthOption, TruthOption];
}

export const TRUTH_CATEGORIES: TruthCategory[] = [
  {
    id: 'old_world',
    name: 'The Old World',
    options: [
      {
        label: 'Driven out by the Skulde',
        description: 'The savage clans called the Skulde invaded the kingdoms of the Old World. They ravaged the land and slaughtered the people. Your folk, faced with annihilation, sailed to the Ironlands.',
        questStarter: 'An emissary of the Skulde has arrived in the Ironlands. They are seeking something — or someone. Who or what do they want, and what will you do to stop them?',
      },
      {
        label: 'Plague swept the Old World',
        description: 'A devastating plague swept the Old World. Thousands fled the sickness. Most did not survive the passage to the Ironlands.',
        questStarter: 'A sickness has broken out in a nearby settlement. Some say it is the old plague, somehow brought here. Others fear it is something new. You must investigate.',
      },
      {
        label: 'We have always been here',
        description: 'The Old World is a distant memory, a vague notion of somewhere else. The Ironlands is your home. Your people have lived here for generations, and they know nothing else.',
        questStarter: 'A ship arrives from across the sea. The people aboard speak a language you half-recognize. They claim to be your distant kin, and they bring dark tidings of the Old World.',
      },
    ],
  },
  {
    id: 'iron',
    name: 'Iron',
    options: [
      {
        label: 'The Ironlands are rich in iron',
        description: 'The Ironlands are richly veined with iron ore. The people depend on iron for their tools and weapons, and the metal is intertwined with their culture and identity.',
        questStarter: 'A rich vein of iron ore has been discovered, but the land is claimed by a powerful warlord. Others will want that iron. What will you do?',
      },
      {
        label: 'Bleak weather and iron skies',
        description: 'The iron-grey skies, the hard winters, the bleak landscape — our people gave this land its name not for any ore, but for the iron hardness required to survive here.',
        questStarter: 'An endless winter has set in. Crops fail, animals die, and the people grow desperate. Something has thrown the seasons out of balance. You must find out what.',
      },
      {
        label: 'Inscrutable metal pillars',
        description: 'We find iron-black pillars of metal throughout the land. They cannot be broken, worked, or melted. Their origin is unknown, and no one can say what they mean or who left them.',
        questStarter: 'A new pillar has appeared in the middle of a settlement overnight. It stands where a home once was. The family who lived there is gone. What happened to them?',
      },
    ],
  },
  {
    id: 'legacies',
    name: 'Legacies',
    options: [
      {
        label: 'We are the first humans here',
        description: 'The Ironlands were uninhabited before your people arrived. The Firstborn — the elves, giants, and other elder races — were here before you, but no human had ever set foot on this land.',
        questStarter: 'Ruins have been discovered deep in the wilds — ruins built for human hands. If your people were the first here, who built them?',
      },
      {
        label: 'The Broken came before us',
        description: 'Other humans were here before us. We call them the Broken, for their strange customs and fractured lives. They are our kin but also our enemies, competing for the same land and resources.',
        questStarter: 'A Broken settlement has been found destroyed — not by human hand. Something killed everyone there and left strange marks behind. You must investigate.',
      },
      {
        label: 'Ancient ruins predate the Firstborn',
        description: 'Something built great things here long before the Firstborn walked the land. Massive ruins dot the Ironlands — architecture unlike anything we can explain. Whatever made them is gone, but perhaps not forgotten.',
        questStarter: 'A scholar claims to have decoded the writing inside an ancient ruin. She says she knows what destroyed the people who built it. Now someone has silenced her before she could share her findings.',
      },
    ],
  },
  {
    id: 'communities',
    name: 'Communities',
    options: [
      {
        label: 'Few and scattered',
        description: 'We are few in number. Most settlements are small, isolated steadings — a handful of families scratching out a living against the land. Entire regions may be empty of human life.',
        questStarter: 'A beloved steading has gone silent. You traveled there and found everyone dead — or gone. What happened, and are any survivors still out there?',
      },
      {
        label: 'Circles of villages',
        description: 'The Ironlands supports a moderate population. Settlements range from small steadings to modest villages. Circles of allied communities cluster together for mutual protection and trade.',
        questStarter: 'Two allied villages have come into conflict over resources. The tension threatens to break the circle apart. Without their alliance, both communities are vulnerable. Can you broker peace?',
      },
      {
        label: 'Havens connected by roads',
        description: 'A few large, thriving havens anchor the Ironlands. Roads connect them, and trade flows between them. But the roads are not always safe, and much of the land between havens remains wild.',
        questStarter: 'Bandits have taken control of a stretch of road between two havens. Trade has stopped, and the communities are suffering. You must clear the road.',
      },
    ],
  },
  {
    id: 'leaders',
    name: 'Leaders',
    options: [
      {
        label: 'Leadership is varied and contested',
        description: 'Some communities are led by a council of elders. Others follow a charismatic warrior or a cunning merchant. Priests hold power in some places. In others, leadership is settled by ritual combat.',
        questStarter: 'The leader of a settlement has died under suspicious circumstances. Two factions vie for control, and violence seems certain. You must find the truth and help restore order before it comes to bloodshed.',
      },
      {
        label: 'Overseers elected every seventh spring',
        description: 'Overseers lead our communities. They are chosen in elections held every seventh spring. It is a system of checks — no one holds power too long. But elections can be corrupted.',
        questStarter: 'Rumors surface that the upcoming election is being manipulated. Someone is buying votes and threatening dissenters. If the wrong person takes power, the consequences will be severe.',
      },
      {
        label: 'Clan-chiefs hold power',
        description: 'Powerful clan-chiefs rule the Ironlands. They are warriors and leaders who inherited power or seized it. Their rule is absolute within their territory. Oaths of fealty bind communities to a chief\'s service.',
        questStarter: 'A clan-chief demands tribute your people cannot afford. If you refuse, she has threatened to take it by force. If you comply, your people will starve. You must find another way.',
      },
    ],
  },
  {
    id: 'defense',
    name: 'Defense',
    options: [
      {
        label: 'The people stand together',
        description: 'There are no professional soldiers in most of the Ironlands. When danger threatens, the community defends itself. Every man and woman capable of fighting does so.',
        questStarter: 'A brutal threat has emerged that a settlement cannot handle alone. You must rally neighboring communities to mount a defense — but they have their own fears and grudges.',
      },
      {
        label: 'Wardens protect the people',
        description: 'Wardens are professional warriors, scouts, and militia who protect Ironlander communities. They are respected members of their settlements, trained and equipped for their role.',
        questStarter: 'The wardens of a settlement have been struck by a mysterious affliction — all of them at once. Without their protection, the settlement is helpless. You must discover the cause and find a cure.',
      },
      {
        label: 'Warbands carry banners',
        description: 'Powerful warbands roam the Ironlands, owing loyalty to their banners and to the leaders who command them. They offer protection — for a price. Some are honorable; others are little better than raiders.',
        questStarter: 'A warband has been hired to protect a settlement, but they have turned predatory — demanding more than was agreed and threatening violence. You must deal with them.',
      },
    ],
  },
  {
    id: 'mysticism',
    name: 'Mysticism',
    options: [
      {
        label: 'The old ways offer comfort, not power',
        description: 'Magic is superstition and ritual, a way of making sense of an uncaring world. Some mystics have genuine skill with herbs, healing, and reading the land — but no true power. Real magic is a myth.',
        questStarter: 'A mystic claims she has found a way to awaken true magic. Others call her a fraud. But strange things are happening around her. What is the truth?',
      },
      {
        label: 'Magic is rare and dangerous',
        description: 'True magic exists, but it is rare and corrupting. Those who wield it pay a price — in years, in sanity, in humanity. Most people fear it. The wise avoid it.',
        questStarter: 'You have encountered unmistakable evidence of powerful magic. Someone — or something — is wielding it. Finding them will not be safe.',
      },
      {
        label: 'Magic courses through the land',
        description: 'Magic flows through the Ironlands like invisible rivers. Those with the gift can tap it and do wonders. The land itself is alive with power, and the Firstborn are its natural stewards.',
        questStarter: 'A source of magical power has been corrupted. It is poisoning the land around it, and creatures and people near it are changing. You must find the source and cleanse it.',
      },
    ],
  },
  {
    id: 'religion',
    name: 'Religion',
    options: [
      {
        label: 'The gods have abandoned us',
        description: 'If the gods ever existed, they are gone. Temples stand empty. Prayers go unanswered. We are alone in a cold universe, and we have learned to rely on iron and oaths instead of divine favor.',
        questStarter: 'Someone claims to have received a vision from a god — and the vision has proven accurate. Is it genuine? And if so, what does it mean that a god is paying attention again?',
      },
      {
        label: 'We honor the old gods and new',
        description: 'Our people brought their old gods from across the sea, and here they encountered new powers worthy of worship. We honor both, maintaining old traditions while adapting to a new land.',
        questStarter: 'A conflict has erupted between followers of the old gods and those of a new faith. Sacred sites are being desecrated. Unless someone intervenes, blood will flow.',
      },
      {
        label: 'Priests hold great sway',
        description: 'The gods are real, and their priests speak for them. The faithful are many, and the priests who lead them hold significant political and social power in most communities.',
        questStarter: 'A powerful priest has declared a rival settlement heretics. She is rallying her followers to march against them. You must stop her before innocents are slaughtered.',
      },
    ],
  },
  {
    id: 'firstborn',
    name: 'The Firstborn',
    options: [
      {
        label: 'The Firstborn are legends',
        description: 'The Firstborn — elves, giants, varou — have passed into legend. They are rarely seen, and most people believe they are gone. A few claim to have glimpsed them in the deep wilds.',
        questStarter: 'You found unmistakable evidence of Firstborn passage — recent, not ancient. If they are out there, why have they made themselves known now?',
      },
      {
        label: 'The Firstborn keep to themselves',
        description: 'The Firstborn live apart. They have chosen isolation, retreating from the Ironlanders who have encroached on their ancient lands. They do not attack, but they do not welcome contact.',
        questStarter: 'A delegation to the Firstborn has vanished. The mission was a secret — if it becomes public, it could shatter a fragile peace. You must find out what happened.',
      },
      {
        label: 'The Firstborn hold great power',
        description: 'The elves, giants, and other Firstborn are a powerful presence in the Ironlands. They tolerate the Ironlanders — barely. Their goodwill must be maintained, and crossing them is perilous.',
        questStarter: 'A reckless group of Ironlanders has committed a serious transgression against the Firstborn. The Firstborn\'s patience has snapped, and they are demanding justice. You must navigate the fallout.',
      },
    ],
  },
  {
    id: 'beasts',
    name: 'Beasts',
    options: [
      {
        label: 'The great beasts are legend',
        description: 'The monstrous beasts of story — dragons, krakens, great bears the size of houses — are myth. The wild is dangerous, but its dangers are natural animals, not monsters.',
        questStarter: 'Something has killed livestock and left tracks unlike anything a hunter has ever seen. If monsters are real, everything people believed is wrong.',
      },
      {
        label: 'Monstrous beasts stalk the wilds',
        description: 'Terrible creatures lurk in the dark places of the Ironlands — in the deep forests, the mountain passes, the old ruins. They are rare, but they are real, and they are lethal.',
        questStarter: 'A beast has begun terrorizing a settlement, killing animals and people alike. It is not acting like a natural predator — something is driving it. You must deal with it.',
      },
      {
        label: 'Beasts roam into settled lands',
        description: 'The great beasts are numerous and bold. They roam from the reaches into areas humans have settled, and encounters are common. Life in the Ironlands means knowing how to deal with monsters.',
        questStarter: 'A massive beast has taken up residence near a settlement, and the people are trapped. You must drive it away — or destroy it.',
      },
    ],
  },
  {
    id: 'horrors',
    name: 'Horrors',
    options: [
      {
        label: 'Horrors are stories told in the dark',
        description: 'The dead stay dead. Demons are metaphors for human cruelty. The things that go bump in the night are wild animals or desperate people. There are no true horrors in the Ironlands.',
        questStarter: 'A series of deaths has people terrified — they say a horror is responsible. You are skeptical. But when you investigate, you are not sure what to believe.',
      },
      {
        label: 'We are wary of dark places',
        description: 'Horrors exist, but they are rare and confined to the dark places — old ruins, deep forests, cursed ground. Most people never encounter one. Those who do rarely survive to tell it clearly.',
        questStarter: 'Something has awakened in an old ruin. People nearby are going missing. You must enter the ruin and face whatever is there.',
      },
      {
        label: 'The dead do not rest',
        description: 'We burn our dead. Always. Because if we do not, they rise. The walking dead are a persistent horror in the Ironlands, and everyone knows it. The rituals are not superstition — they are necessity.',
        questStarter: 'A settlement failed to burn their dead after a plague wiped them out. Now the dead walk there. You must deal with the rising before it spreads.',
      },
    ],
  },
];
