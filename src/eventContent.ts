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

export const TSHIRT_SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const;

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
  'Race Day Morning (7 February 2027)',
  'Pre-Event BIB Expo & Race Day',
  'Full Event Week Preparation & Race Day',
] as const;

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
  active: boolean;
};

export const DEFAULT_MARATHON_CATEGORIES: MarathonCategory[] = [
  {
    id: 'cat-3k',
    name: '3 KM Fun Run',
    nameTa: '3 கி.மீ மகிழ்ச்சி ஓட்டம் (Fun Run)',
    distance: '3 KM',
    fee: '450',
    ageLimit: 'Open to all eligible ages (Minors need parent/guardian consent)',
    ageLimitTa: 'அனைத்து வயதினருக்கும் (சிறார்களுக்கு பெற்றோர் சம்மதம் அவசியம்)',
    eligibility: 'Men, Women, Boys, Girls, Beginners, Students & Senior Citizens',
    eligibilityTa: 'ஆண்கள், பெண்கள், மாணவர்கள், தொடக்கநிலையாளர்கள் & மூத்த குடிமக்கள்',
    inclusions: 'Official Event T-Shirt, Finisher Certificate & Refreshments',
    inclusionsTa: 'நிகழ்வு டி-ஷர்ட், நிறைவுச் சான்றிதழ் & உணவு / பானம்',
    prizeNote: 'To be announced by Organiser',
    prizeNoteTa: 'அமைப்பாளர்களால் அறிவிக்கப்படும்',
    active: true,
  },
  {
    id: 'cat-5k',
    name: '5 KM Marathon',
    nameTa: '5 கி.மீ மாரத்தான்',
    distance: '5 KM',
    fee: '450',
    ageLimit: 'Open to all eligible ages (Minors need parent/guardian consent)',
    ageLimitTa: 'அனைத்து வயதினருக்கும் (சிறார்களுக்கு பெற்றோர் சம்மதம் அவசியம்)',
    eligibility: 'Men, Women, School & College Students, Working Professionals',
    eligibilityTa: 'ஆண்கள், பெண்கள், பள்ளி & கல்லூரி மாணவர்கள், பணியாளர்கள்',
    inclusions: 'Official Event T-Shirt, Finisher Certificate & Refreshments',
    inclusionsTa: 'நிகழ்வு டி-ஷர்ட், நிறைவுச் சான்றிதழ் & உணவு / பானம்',
    prizeNote: 'To be announced by Organiser',
    prizeNoteTa: 'அமைப்பாளர்களால் அறிவிக்கப்படும்',
    active: true,
  },
  {
    id: 'cat-10k',
    name: '10 KM Marathon',
    nameTa: '10 கி.மீ மாரத்தான்',
    distance: '10 KM',
    fee: '450',
    ageLimit: 'Open to all eligible ages (Minors need parent/guardian consent)',
    ageLimitTa: 'அனைத்து வயதினருக்கும் (சிறார்களுக்கு பெற்றோர் சம்மதம் அவசியம்)',
    eligibility: 'Men, Women, Regular & Experienced Runners across all groups',
    eligibilityTa: 'ஆண்கள், பெண்கள், அனுபவ & உடற்பயிற்சி ஓட்டப்பந்தய வீரர்கள்',
    inclusions: 'Official Event T-Shirt, Finisher Certificate & Refreshments',
    inclusionsTa: 'நிகழ்வு டி-ஷர்ட், நிறைவுச் சான்றிதழ் & உணவு / பானம்',
    prizeNote: 'To be announced by Organiser',
    prizeNoteTa: 'அமைப்பாளர்களால் அறிவிக்கப்படும்',
    active: true,
  },
];

export type ScheduleEntry = {
  id: string;
  time: string;
  timeTa: string;
  title: string;
  titleTa: string;
  description: string;
  descriptionTa: string;
};

export const DEFAULT_SCHEDULE: ScheduleEntry[] = [
  {
    id: 'sch-1',
    time: 'To be announced',
    timeTa: 'அறிவிக்கப்படும்',
    title: 'Participant Reporting',
    titleTa: 'பங்கேற்பாளர் வருகை',
    description: 'Runners arrive at Thamarai Matric Higher Secondary School, Thamaraipalayam.',
    descriptionTa: 'தாமரை மெட்ரிக் மேல்நிலைப் பள்ளி, தாமரைப்பாளையம் மைதானத்திற்கு வருகை.',
  },
  {
    id: 'sch-2',
    time: 'To be announced',
    timeTa: 'அறிவிக்கப்படும்',
    title: 'Registration Verification',
    titleTa: 'பதிவு சரிபார்ப்பு',
    description: 'Quick QR check-in using Registration ID (MY27-XXXXXX) at the check-in desk.',
    descriptionTa: 'பதிவு எண் (MY27-XXXXXX) மற்றும் QR குறியீடு மூலம் விரைவுச் சரிபார்ப்பு.',
  },
  {
    id: 'sch-3',
    time: 'To be announced',
    timeTa: 'அறிவிக்கப்படும்',
    title: 'BIB Distribution',
    titleTa: 'BIB எண் வழங்குதல்',
    description: 'Collection of category-wise running BIB and Official Event T-Shirt.',
    descriptionTa: 'பந்தயப் பிரிவு வாரியான BIB எண் மற்றும் அதிகாரப்பூர்வ டி-ஷர்ட் வழங்குதல்.',
  },
  {
    id: 'sch-4',
    time: 'To be announced',
    timeTa: 'அறிவிக்கப்படும்',
    title: 'Warm-Up Session',
    titleTa: 'உடல் தயார்நிலை பயிற்சி (Warm-Up)',
    description: 'Guided dynamic stretching and safety briefing for all male and female runners.',
    descriptionTa: 'அனைத்துப் பங்கேற்பாளர்களுக்கும் கூட்டு உடற்பயிற்சி & பாதுகாப்பு அறிவுரைகள்.',
  },
  {
    id: 'sch-5',
    time: 'To be announced',
    timeTa: 'அறிவிக்கப்படும்',
    title: 'Marathon Flag-Off',
    titleTa: 'மாரத்தான் தொடக்கம் (Flag-Off)',
    description: 'Flag-off for 10 KM Marathon, 5 KM Marathon, and 3 KM Fun Run categories.',
    descriptionTa: '10 கி.மீ, 5 கி.மீ மாரத்தான் மற்றும் 3 கி.மீ மகிழ்ச்சி ஓட்டத்தின் தொடக்கம்.',
  },
  {
    id: 'sch-6',
    time: 'To be announced',
    timeTa: 'அறிவிக்கப்படும்',
    title: 'Finish-Line Activities',
    titleTa: 'இறுதிக் கோடு & புத்துணர்ச்சி',
    description: 'Finish-line welcome, hydration recovery, refreshments / food, and Finisher Certificates.',
    descriptionTa: 'இறுதிக் கோட்டு வரவேற்பு, குடிநீர், உணவு & நிறைவுச் சான்றிதழ் வழங்குதல்.',
  },
  {
    id: 'sch-7',
    time: 'To be announced',
    timeTa: 'அறிவிக்கப்படும்',
    title: 'Prize Distribution',
    titleTa: 'பரிசு வழங்குதல்',
    description: 'Honouring winners, special awards, and age-category achievers announced by the Organiser.',
    descriptionTa: 'வெற்றியாளர்கள் மற்றும் சிறப்புப் பிரிவு சாதனையாளர்களுக்குப் பரிசு வழங்குதல்.',
  },
  {
    id: 'sch-8',
    time: 'To be announced',
    timeTa: 'அறிவிக்கப்படும்',
    title: 'Closing Ceremony',
    titleTa: 'நிறைவு விழா',
    description: 'Vote of thanks by Namma Uzhavargal Foundation, volunteers, and community partners.',
    descriptionTa: 'நம்ம உழவர்கள் அறக்கட்டளை சார்பில் நன்றியுரை மற்றும் நிறைவு நிகழ்ச்சி.',
  },
];

export type PrizeEntry = {
  id: string;
  tier: string;
  tierTa: string;
  division: string;
  divisionTa: string;
  details: string;
  detailsTa: string;
};

export const DEFAULT_PRIZES: PrizeEntry[] = [
  {
    id: 'prz-1',
    tier: 'First Prize',
    tierTa: 'முதல் பரிசு',
    division: 'Male & Female Categories (Configurable)',
    divisionTa: 'ஆண்கள் & பெண்கள் பிரிவு (தனித்தனியாக)',
    details: 'To be confirmed and updated by Organiser in Admin Dashboard.',
    detailsTa: 'அமைப்பாளர்களால் உறுதி செய்யப்பட்டு அறிவிக்கப்படும்.',
  },
  {
    id: 'prz-2',
    tier: 'Second Prize',
    tierTa: 'இரண்டாம் பரிசு',
    division: 'Male & Female Categories (Configurable)',
    divisionTa: 'ஆண்கள் & பெண்கள் பிரிவு (தனித்தனியாக)',
    details: 'To be confirmed and updated by Organiser in Admin Dashboard.',
    detailsTa: 'அமைப்பாளர்களால் உறுதி செய்யப்பட்டு அறிவிக்கப்படும்.',
  },
  {
    id: 'prz-3',
    tier: 'Third Prize',
    tierTa: 'மூன்றாம் பரிசு',
    division: 'Male & Female Categories (Configurable)',
    divisionTa: 'ஆண்கள் & பெண்கள் பிரிவு (தனித்தனியாக)',
    details: 'To be confirmed and updated by Organiser in Admin Dashboard.',
    detailsTa: 'அமைப்பாளர்களால் உறுதி செய்யப்பட்டு அறிவிக்கப்படும்.',
  },
  {
    id: 'prz-4',
    tier: 'Special Awards',
    tierTa: 'சிறப்பு விருதுகள்',
    division: 'All Participants',
    divisionTa: 'அனைத்துப் பங்கேற்பாளர்கள்',
    details: 'Recognition for inspiring finishers and community participation groups.',
    detailsTa: 'ஊக்கமளிக்கும் ஓட்டப்பந்தய வீரர்கள் & சமூகப் பங்கேற்பாளர்களுக்குப் பாராட்டு.',
  },
  {
    id: 'prz-5',
    tier: 'Age Category Awards',
    tierTa: 'வயதுப் பிரிவு விருதுகள்',
    division: 'Youth, Adult & Senior Divisions',
    divisionTa: 'இளைஞர், பெரியோர் & மூத்த குடிமக்கள் பிரிவு',
    details: 'Configurable age-group honours across Men, Women, Boys & Girls.',
    detailsTa: 'ஆண்கள், பெண்கள், சிறுவர் & சிறுமியர் வயதுப் பிரிவு வாரியான கௌரவம்.',
  },
];

export type BenefitsGalleryItem = {
  id: 'tshirt' | 'certificate' | 'food' | 'benefits';
  image: string;
  sampleLabel: boolean;
};

export const BENEFITS_MEDIA: BenefitsGalleryItem[] = [
  { id: 'tshirt', image: '/gallery/tshirt.jpg', sampleLabel: true },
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
