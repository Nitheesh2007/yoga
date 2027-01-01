export const DISTRICT_OPTIONS = [
  'Erode',
  'Coimbatore',
  'Tiruppur',
  'Salem',
  'Namakkal',
  'Karur',
  'Dharmapuri',
  'Krishnagiri',
  'Madurai',
  'Tiruchirappalli',
  'Chennai',
  'Other',
] as const;

export const INDIAN_STATES = [
  'Tamil Nadu',
  'Kerala',
  'Karnataka',
  'Puducherry',
  'Andhra Pradesh',
  'Telangana',
  'Other',
] as const;

export const TSHIRT_SIZES = [
  'XS (34 inches)',
  'S (36 inches)',
  'M (38 inches)',
  'L (40 inches)',
  'XL (42 inches)',
  'XXL (44 inches)',
  '3XL (46 inches)',
] as const;

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const INSTITUTION_TYPES = [
  'Individual / Open Public',
  'School',
  'College',
  'Working Professional / Corporate',
  'Sports Club / Athletics Academy',
  'Senior Citizen / Community Group',
] as const;

export const SPONSOR_TIERS = [
  'Title Sponsor',
  'Gold Sponsor',
  'Silver Sponsor',
  'Supporting Partners',
  'Medical Partners',
  'Media Partners',
] as const;

export type SponsorTier = (typeof SPONSOR_TIERS)[number];

export const VOLUNTEER_INTERESTS = [
  'Route Marshaling & Crowd Guidance',
  'Registration & BIB Distribution Desk',
  'Hydration & Refreshments Support',
  'Medical & First Aid Coordination',
  'Start / Finish Line Support',
  'Photography, Media & Stage Support',
] as const;

export const VOLUNTEER_AVAILABILITY = [
  'Race Day Morning (7 June 2027)',
  'World Environment Day Setup (6 June 2027) & Race Day (7 June 2027)',
  'Full Event Week Preparation & Race Day',
] as const;

export const DONATION_PRESET_AMOUNTS = [500, 1000, 2500, 5000] as const;

export const DONATION_PROJECTS = [
  {
    value: 'General Allocation',
    en: '-- General Foundation Allocation --',
    ta: '-- பொது அறக்கட்டளை நல நிதி --',
  },
  {
    value: 'Farmers & Sustainable Agriculture Support',
    en: 'NUF-AGRI-01 — Farmers & Sustainable Agriculture Support',
    ta: 'NUF-AGRI-01 — உழவர்கள் & இயற்கை விவசாய ஆதரவு',
  },
  {
    value: 'World Environment Day Tree & Water Drive',
    en: 'NUF-ENV-02 — World Environment Day Tree Planting & Water Conservation',
    ta: 'NUF-ENV-02 — உலக சுற்றுச்சூழல் தின மரம் நடுதல் & நீர் பாதுகாப்பு',
  },
  {
    value: 'Youth Sports & Rural Fitness Initiative',
    en: 'NUF-SPR-03 — Grand Marathon 2027 & Youth Sports Empowerment',
    ta: 'NUF-SPR-03 — மாபெரும் மாரத்தான் 2027 & இளைஞர் விளையாட்டு மேம்பாடு',
  },
  {
    value: 'Rural Healthcare & Community Welfare',
    en: 'NUF-WEL-04 — Rural Education, Medical Camps & Community Welfare',
    ta: 'NUF-WEL-04 — கிராமப்புற கல்வி, மருத்துவ முகாம் & சமூக நலன்',
  },
] as const;

export const DONATION_CAMPAIGNS = [
  {
    value: 'No Specific Campaign',
    en: '-- No Specific Campaign --',
    ta: '-- குறிப்பிட்ட பிரச்சாரம் இல்லை --',
  },
  {
    value: 'Support Grand Marathon 2027 (World Environment Day Edition)',
    en: 'Support Grand Marathon 2027 (World Environment Day Edition)',
    ta: 'மாபெரும் மாரத்தான் 2027 & சுற்றுச்சூழல் தின ஆதரவு',
  },
  {
    value: 'Join & Support Sustainable Agriculture Mission',
    en: 'Join & Support Sustainable Agriculture Mission',
    ta: 'இணைந்து விவசாயத்தை ஆதரிக்கும் இயக்கம்',
  },
] as const;

export type ExtraPrizeRank = {
  rank: string;
  rankTa: string;
  amount: string;
};

export type MarathonCategory = {
  id: string;
  name: string;
  nameTa: string;
  distance: string;
  fee: string;
  ageLimit: string;
  ageLimitTa: string;
  eligibility: string;
  eligibilityTa: string;
  inclusions: string;
  inclusionsTa: string;
  prizeNote: string;
  prizeNoteTa: string;
  prize1?: string;
  prize2?: string;
  prize3?: string;
  extraPrizes?: ExtraPrizeRank[];
  prizeSummaryTag?: string;
  prizeSummaryTagTa?: string;
  upiId?: string;
  active: boolean;
};

export const DEFAULT_MARATHON_CATEGORIES: MarathonCategory[] = [
  {
    id: 'cat-1-5k',
    name: '1.5 KM Awareness Walk',
    nameTa: '1.5 கி.மீ விழிப்புணர்வு நடை (Awareness Walk)',
    distance: '1.5 KM',
    fee: '299',
    ageLimit: 'Open to all eligible ages (Minors need parent/guardian consent)',
    ageLimitTa: 'அனைத்து வயதினருக்கும் (சிறார்களுக்கு பெற்றோர் சம்மதம் அவசியம்)',
    eligibility: 'Men, Women, Boys, Girls, Beginners, Families & Senior Citizens',
    eligibilityTa: 'ஆண்கள், பெண்கள், குழந்தைகள், குடும்பத்தினர் & மூத்த குடிமக்கள்',
    inclusions: 'Official Event T-Shirt, Finisher Certificate & Refreshments',
    inclusionsTa: 'நிகழ்வு டி-ஷர்ட், நிறைவுச் சான்றிதழ் & உணவு / பானம்',
    prizeNote: '',
    prizeNoteTa: '',
    prize1: '',
    prize2: '',
    prize3: '',
    active: true,
  },
  {
    id: 'cat-3k',
    name: '3 KM Awareness Run',
    nameTa: '3 கி.மீ விழிப்புணர்வு ஓட்டம் (Awareness Run)',
    distance: '3 KM',
    fee: '499',
    ageLimit: 'Open to all eligible ages (Minors need parent/guardian consent)',
    ageLimitTa: 'அனைத்து வயதினருக்கும் (சிறார்களுக்கு பெற்றோர் சம்மதம் அவசியம்)',
    eligibility: 'Men, Women, Boys, Girls, Beginners, Students & Senior Citizens',
    eligibilityTa: 'ஆண்கள், பெண்கள், மாணவர்கள், தொடக்கநிலையாளர்கள் & மூத்த குடிமக்கள்',
    inclusions: 'Official Event T-Shirt, Finisher Certificate & Refreshments',
    inclusionsTa: 'நிகழ்வு டி-ஷர்ட், நிறைவுச் சான்றிதழ் & உணவு / பானம்',
    prizeNote: 'Top 3 Cash Prizes (Men & Women Separately)',
    prizeNoteTa: 'முதல் 3 ரொக்கப் பரிசுகள் (ஆண்கள் & பெண்கள் தனித்தனியே)',
    prize1: '₹3,500',
    prize2: '₹2,500',
    prize3: '₹1,500',
    prizeSummaryTag: 'Total Pool ₹15,000 (Men & Women Separate)',
    prizeSummaryTagTa: 'மொத்தப் பரிசு ₹15,000 (ஆண்கள் & பெண்கள் தனித்தனியே)',
    active: true,
  },
  {
    id: 'cat-5k',
    name: '5 KM Marathon Run',
    nameTa: '5 கி.மீ மாரத்தான் ஓட்டம் (Marathon Run)',
    distance: '5 KM',
    fee: '499',
    ageLimit: 'Open to all eligible ages (Minors need parent/guardian consent)',
    ageLimitTa: 'அனைத்து வயதினருக்கும் (சிறார்களுக்கு பெற்றோர் சம்மதம் அவசியம்)',
    eligibility: 'Men, Women, School & College Students, Working Professionals',
    eligibilityTa: 'ஆண்கள், பெண்கள், பள்ளி & கல்லூரி மாணவர்கள், பணியாளர்கள்',
    inclusions: 'Official Event T-Shirt, Finisher Certificate & Refreshments',
    inclusionsTa: 'நிகழ்வு டி-ஷர்ட், நிறைவுச் சான்றிதழ் & உணவு / பானம்',
    prizeNote: 'Top 5 Cash Prizes (Men & Women Separately)',
    prizeNoteTa: 'முதல் 5 இடங்களுக்கு ரொக்கப் பரிசுகள் (ஆண்கள் & பெண்கள் தனித்தனியே)',
    prize1: '₹5,000',
    prize2: '₹3,500',
    prize3: '₹2,500',
    extraPrizes: [
      { rank: '4th Prize', rankTa: '4-ம் பரிசு', amount: '₹1,500' },
      { rank: '5th Prize', rankTa: '5-ம் பரிசு', amount: '₹1,500' },
    ],
    prizeSummaryTag: '4th & 5th: ₹1,500 each • Total Pool ₹28,000',
    prizeSummaryTagTa: '4 & 5-ம் இடம்: தலா ₹1,500 • மொத்தம் ₹28,000',
    active: true,
  },
  {
    id: 'cat-10k',
    name: '10 KM Cash Prize Pro',
    nameTa: '10 கி.மீ ரொக்கப் பரிசு புரோ (Cash Prize Pro)',
    distance: '10 KM',
    fee: '599',
    ageLimit: 'Open to all eligible ages (Minors need parent/guardian consent)',
    ageLimitTa: 'அனைத்து வயதினருக்கும் (சிறார்களுக்கு பெற்றோர் சம்மதம் அவசியம்)',
    eligibility: 'Men, Women, Regular & Experienced Runners across all groups',
    eligibilityTa: 'ஆண்கள், பெண்கள், அனுபவ & உடற்பயிற்சி ஓட்டப்பந்தய வீரர்கள்',
    inclusions: 'Official Event T-Shirt, Finisher Certificate & Refreshments',
    inclusionsTa: 'நிகழ்வு டி-ஷர்ட், நிறைவுச் சான்றிதழ் & உணவு / பானம்',
    prizeNote: 'Top 10 Cash Prizes (Men & Women Separately)',
    prizeNoteTa: 'முதல் 10 இடங்களுக்கு ரொக்கப் பரிசுகள் (ஆண்கள் & பெண்கள் தனித்தனியே)',
    prize1: '₹8,000',
    prize2: '₹5,000',
    prize3: '₹3,500',
    extraPrizes: [
      { rank: '4th Prize', rankTa: '4-ம் பரிசு', amount: '₹2,500' },
      { rank: '5th Prize', rankTa: '5-ம் பரிசு', amount: '₹2,000' },
      { rank: '6th Prize', rankTa: '6-ம் பரிசு', amount: '₹1,500' },
      { rank: '7th Prize', rankTa: '7-ம் பரிசு', amount: '₹1,500' },
      { rank: '8th Prize', rankTa: '8-ம் பரிசு', amount: '₹1,500' },
      { rank: '9th Prize', rankTa: '9-ம் பரிசு', amount: '₹1,500' },
      { rank: '10th Prize', rankTa: '10-ம் பரிசு', amount: '₹1,500' },
    ],
    prizeSummaryTag: '4th ₹2,500 • 5th ₹2,000 • 6th–10th ₹1,500 • Total Pool ₹57,000',
    prizeSummaryTagTa: '4: ₹2,500 • 5: ₹2,000 • 6–10: ₹1,500 • மொத்தம் ₹57,000',
    active: true,
  },
];

export type ScheduleFlagOffSlot = {
  label: string;
  labelTa: string;
  time: string;
};

export type ScheduleEntry = {
  id: string;
  time: string;
  timeTa: string;
  title: string;
  titleTa: string;
  description: string;
  descriptionTa: string;
  subTimings?: ScheduleFlagOffSlot[];
};

export const DEFAULT_SCHEDULE: ScheduleEntry[] = [
  {
    id: 'sch-1',
    time: '5:00 AM – 5:45 AM',
    timeTa: '5:00 AM – 5:45 AM',
    title: 'Participant Reporting',
    titleTa: 'பங்கேற்பாளர் வருகை',
    description: 'Runners arrive at Sri Amman Kalaiarangam, Near Kombanai Pudur Bus Stop, Kolathupalayam, Erode – 638152, Tamil Nadu.',
    descriptionTa: 'ஸ்ரீ அம்மன் கலையரங்கம், கொம்பனைப் புதூர் பேருந்து நிறுத்தம் அருகில், கொளத்துப்பாளையம், ஈரோடு – 638152 வருகை.',
  },
  {
    id: 'sch-2',
    time: '5:00 AM – 6:00 AM',
    timeTa: '5:00 AM – 6:00 AM',
    title: 'Registration Verification',
    titleTa: 'பதிவு சரிபார்ப்பு',
    description: 'Quick QR check-in using Registration ID (MY27-XXXXXX) at the check-in desk.',
    descriptionTa: 'பதிவு எண் (MY27-XXXXXX) மற்றும் QR குறியீடு மூலம் விரைவுச் சரிபார்ப்பு.',
  },
  {
    id: 'sch-3',
    time: '5:15 AM – 6:15 AM',
    timeTa: '5:15 AM – 6:15 AM',
    title: 'BIB Distribution',
    titleTa: 'BIB எண் வழங்குதல்',
    description: 'Collection of category-wise running BIB and Official Event T-Shirt.',
    descriptionTa: 'பந்தயப் பிரிவு வாரியான BIB எண் மற்றும் அதிகாரப்பூர்வ டி-ஷர்ட் வழங்குதல்.',
  },
  {
    id: 'sch-4',
    time: '6:15 AM – 6:35 AM',
    timeTa: '6:15 AM – 6:35 AM',
    title: 'Warm-Up Session',
    titleTa: 'உடல் தயார்நிலை பயிற்சி (Warm-Up)',
    description: 'Guided dynamic stretching and safety briefing for all male and female runners.',
    descriptionTa: 'அனைத்துப் பங்கேற்பாளர்களுக்கும் கூட்டு உடற்பயிற்சி & பாதுகாப்பு அறிவுரைகள்.',
  },
  {
    id: 'sch-5',
    time: '6:40 AM – 7:05 AM',
    timeTa: '6:40 AM – 7:05 AM',
    title: 'Marathon Flag-Off',
    titleTa: 'மாரத்தான் தொடக்கம் (Flag-Off)',
    description:
      'Flag-off for 10 KM Cash Prize Pro, 5 KM Marathon Run, 3 KM Awareness Run, and 1.5 KM Awareness Walk.',
    descriptionTa: '10 கி.மீ புரோ, 5 கி.மீ மாரத்தான், 3 கி.மீ விழிப்புணர்வு ஓட்டம் & 1.5 கி.மீ நடை தொடக்கம்.',
    subTimings: [
      { label: '10 KM Marathon', labelTa: '10 கி.மீ மாரத்தான்', time: '6:40 AM' },
      { label: '5 KM Marathon', labelTa: '5 கி.மீ மாரத்தான்', time: '6:50 AM' },
      { label: '3 KM Fun Run', labelTa: '3 கி.மீ வேடிக்கை ஓட்டம்', time: '7:00 AM' },
      { label: '1.5 KM Awareness Walk', labelTa: '1.5 கி.மீ விழிப்புணர்வு நடை', time: '7:05 AM' },
    ],
  },
  {
    id: 'sch-6',
    time: '7:15 AM – 8:30 AM',
    timeTa: '7:15 AM – 8:30 AM',
    title: 'Finish-Line Activities',
    titleTa: 'இறுதிக் கோடு & புத்துணர்ச்சி',
    description: 'Finish-line welcome, hydration recovery, refreshments / food, and Finisher Certificates.',
    descriptionTa: 'இறுதிக் கோட்டு வரவேற்பு, குடிநீர், உணவு & நிறைவுச் சான்றிதழ் வழங்குதல்.',
  },
  {
    id: 'sch-7',
    time: '8:30 AM – 9:15 AM',
    timeTa: '8:30 AM – 9:15 AM',
    title: 'Prize Distribution',
    titleTa: 'பரிசு வழங்குதல்',
    description: 'Honouring winners, special awards, and age-category achievers announced by the Organiser.',
    descriptionTa: 'வெற்றியாளர்கள் மற்றும் சிறப்புப் பிரிவு சாதனையாளர்களுக்குப் பரிசு வழங்குதல்.',
  },
  {
    id: 'sch-8',
    time: '9:15 AM – 9:30 AM',
    timeTa: '9:15 AM – 9:30 AM',
    title: 'Closing Ceremony',
    titleTa: 'நிறைவு விழா',
    description: 'Vote of thanks by Namma Uzhavargal Foundation, volunteers, and community partners.',
    descriptionTa: 'நம்ம உழவர்கள் அறக்கட்டளை சார்பில் நன்றியுரை மற்றும் நிறைவு நிகழ்ச்சி.',
  },
];

export type PrizeEntry = {
  id: string;
  distance?: string;
  image?: string;
  tier: string;
  tierTa: string;
  division: string;
  divisionTa: string;
  firstPrize?: string;
  secondPrize?: string;
  thirdPrize?: string;
  extraPrizes?: ExtraPrizeRank[];
  details: string;
  detailsTa: string;
};

export const DEFAULT_PRIZES: PrizeEntry[] = [
  {
    id: 'prz-10k',
    distance: '10 KM',
    image: '/prizes/prize-10k.jpg',
    tier: '10 KM Marathon — Top 10 Prizes',
    tierTa: '10 கி.மீ மாரத்தான் — முதல் 10 பரிசுகள்',
    division: "Men's Category & Women's Category",
    divisionTa: 'ஆண்கள் பிரிவு & பெண்கள் பிரிவு',
    firstPrize: '₹8,000',
    secondPrize: '₹5,000',
    thirdPrize: '₹3,500',
    extraPrizes: [
      { rank: '4th Prize', rankTa: '4-ம் பரிசு', amount: '₹2,500' },
      { rank: '5th Prize', rankTa: '5-ம் பரிசு', amount: '₹2,000' },
      { rank: '6th Prize', rankTa: '6-ம் பரிசு', amount: '₹1,500' },
      { rank: '7th Prize', rankTa: '7-ம் பரிசு', amount: '₹1,500' },
      { rank: '8th Prize', rankTa: '8-ம் பரிசு', amount: '₹1,500' },
      { rank: '9th Prize', rankTa: '9-ம் பரிசு', amount: '₹1,500' },
      { rank: '10th Prize', rankTa: '10-ம் பரிசு', amount: '₹1,500' },
    ],
    details: 'Top 10 Cash Prizes separately for Men & Women — 1st ₹8,000, 2nd ₹5,000, 3rd ₹3,500, 4th ₹2,500, 5th ₹2,000, 6th–10th ₹1,500 each (Total ₹57,000).',
    detailsTa: 'ஆண்கள் & பெண்களுக்குத் தனித்தனி முதல் 10 பரிசுகள் — 1: ₹8,000, 2: ₹5,000, 3: ₹3,500, 4: ₹2,500, 5: ₹2,000, 6–10: தலா ₹1,500 (மொத்தம் ₹57,000).',
  },
  {
    id: 'prz-5k',
    distance: '5 KM',
    image: '/prizes/prize-5k.jpg',
    tier: '5 KM Marathon — Top 5 Prizes',
    tierTa: '5 கி.மீ மாரத்தான் — முதல் 5 பரிசுகள்',
    division: "Men's Category & Women's Category",
    divisionTa: 'ஆண்கள் பிரிவு & பெண்கள் பிரிவு',
    firstPrize: '₹5,000',
    secondPrize: '₹3,500',
    thirdPrize: '₹2,500',
    extraPrizes: [
      { rank: '4th Prize', rankTa: '4-ம் பரிசு', amount: '₹1,500' },
      { rank: '5th Prize', rankTa: '5-ம் பரிசு', amount: '₹1,500' },
    ],
    details: 'Top 5 Cash Prizes separately for Men & Women — 1st ₹5,000, 2nd ₹3,500, 3rd ₹2,500, 4th–5th ₹1,500 each (Total ₹28,000).',
    detailsTa: 'ஆண்கள் & பெண்களுக்குத் தனித்தனி முதல் 5 பரிசுகள் — 1: ₹5,000, 2: ₹3,500, 3: ₹2,500, 4–5: தலா ₹1,500 (மொத்தம் ₹28,000).',
  },
  {
    id: 'prz-3k',
    distance: '3 KM',
    image: '/prizes/prize-3k.jpg',
    tier: '3 KM Fun Run — Top 3 Prizes',
    tierTa: '3 கி.மீ வேடிக்கை ஓட்டம் — முதல் 3 பரிசுகள்',
    division: "Men's Category & Women's Category",
    divisionTa: 'ஆண்கள் பிரிவு & பெண்கள் பிரிவு',
    firstPrize: '₹3,500',
    secondPrize: '₹2,500',
    thirdPrize: '₹1,500',
    details: 'Top 3 Cash Prizes separately for Men & Women — 1st ₹3,500, 2nd ₹2,500, 3rd ₹1,500 (Total ₹15,000).',
    detailsTa: 'ஆண்கள் & பெண்களுக்குத் தனித்தனி முதல் 3 பரிசுகள் — 1: ₹3,500, 2: ₹2,500, 3: ₹1,500 (மொத்தம் ₹15,000).',
  },
];

export type BenefitsGalleryItem = {
  id: 'tshirt' | 'certificate' | 'food' | 'benefits';
  image: string;
  sampleLabel: boolean;
};

export const BENEFITS_MEDIA: BenefitsGalleryItem[] = [
  { id: 'tshirt', image: '/gallery/tshirt.jpg', sampleLabel: false },
  { id: 'certificate', image: '/gallery/certificate.jpg', sampleLabel: true },
  { id: 'food', image: '/gallery/food.jpg', sampleLabel: true },
  { id: 'benefits', image: '/gallery/benefits.jpg', sampleLabel: true },
];

export type EventGalleryPhoto = {
  id: string;
  title: string;
  titleTa: string;
  category: 'Running' | 'Training' | 'Preparations' | 'Volunteers' | 'Highlights';
  image: string;
};

export const DEFAULT_EVENT_GALLERY: EventGalleryPhoto[] = [
  {
    id: 'gal-1',
    title: 'Men & Women Running Together in Unity',
    titleTa: 'ஒற்றுமையுடன் ஓடும் ஆண்கள் & பெண்கள்',
    category: 'Running',
    image: '/hero-marathon.jpg',
  },
  {
    id: 'gal-2',
    title: 'Morning Warm-Up & Community Training',
    titleTa: 'காலைப் பயிற்சி & உடல் தயார்நிலை',
    category: 'Training',
    image: '/gallery/training.jpg',
  },
  {
    id: 'gal-3',
    title: 'Official Marathon Jersey & Kit Preparation',
    titleTa: 'அதிகாரப்பூர்வ ஜெர்சி & கிட் ஏற்பாடுகள்',
    category: 'Preparations',
    image: '/gallery/tshirt.jpg',
  },
  {
    id: 'gal-4',
    title: 'BIB Check-In & Volunteer Support Desk',
    titleTa: 'BIB சரிபார்ப்பு & தன்னார்வலர் உதவி மையம்',
    category: 'Volunteers',
    image: '/gallery/benefits.jpg',
  },
  {
    id: 'gal-5',
    title: 'Post-Run Refreshments & Recovery Station',
    titleTa: 'ஓட்டத்திற்குப் பின் புத்துணர்ச்சி & உணவு',
    category: 'Highlights',
    image: '/gallery/food.jpg',
  },
  {
    id: 'gal-6',
    title: 'Finisher Certificate Sample Edition',
    titleTa: 'நிறைவுச் சான்றிதழ் மாதிரி',
    category: 'Highlights',
    image: '/gallery/certificate.jpg',
  },
];
