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
