export const CLASS_OPTIONS = [
  '4th Standard',
  '5th Standard',
  '6th Standard',
  '7th Standard',
  '8th Standard',
  '9th Standard',
  '10th Standard',
  '11th Standard',
  '12th Standard',
] as const;

export const COLLEGE_DEPARTMENTS = [
  'B.A. (Arts & Humanities)',
  'B.Sc. (Science)',
  'B.Sc. Computer Science / IT',
  'B.Com. (Commerce)',
  'BBA / BBM (Management)',
  'BCA (Computer Applications)',
  'B.E. / B.Tech (Engineering)',
  'B.Ed. (Education)',
  'Diploma / Polytechnic',
  'Postgraduate (M.A. / M.Sc. / M.Com. / MBA / MCA)',
  'Other',
] as const;

export const PUBLIC_CATEGORIES = [
  'General Public',
  'Working Professional',
  'Business / Self-Employed',
  'Homemaker',
  'Senior Citizen',
  'Youth / Volunteer',
  'Other',
] as const;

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

export const TSHIRT_SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const;

export type GalleryItem = {
  id: 'tshirt' | 'yogamat' | 'certificate' | 'food';
  image: string;
  sampleLabel: boolean;
};

export const GALLERY_MEDIA: GalleryItem[] = [
  { id: 'tshirt', image: '/gallery/tshirt.jpg', sampleLabel: true },
  { id: 'yogamat', image: '/gallery/yogamat.jpg', sampleLabel: true },
  { id: 'certificate', image: '/gallery/certificate.jpg', sampleLabel: true },
  { id: 'food', image: '/gallery/food.jpg', sampleLabel: true },
];
