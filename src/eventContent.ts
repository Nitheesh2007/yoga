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

export const SIZE_GUIDE = [
  { size: 'S', note: 'Chest 36" · Small' },
  { size: 'M', note: 'Chest 38" · Medium' },
  { size: 'L', note: 'Chest 40" · Large' },
  { size: 'XL', note: 'Chest 42" · Extra Large' },
  { size: 'XXL', note: 'Chest 44" · Double XL' },
] as const;

export const SCHEDULE_ITEMS = [
  {
    time: '6:15 AM – 6:45 AM',
    title: 'Reporting, Check-In & Zone Allocation',
    description:
      'Students check in with their Registration ID (MY27-xxxxxx), collect or wear the official Event T-shirt, and take assigned positions by school/college group.',
  },
  {
    time: '6:45 AM – 7:00 AM',
    title: 'Welcome Address & Morning Briefing',
    description:
      'Opening remarks by Namma Uzhavargal Foundation, posture safety instructions, and alignment cues for the mass session.',
  },
  {
    time: '7:00 AM – 7:30 AM',
    title: 'Invocation, Pranayama & Joint Warm-Up',
    description:
      'Calming deep-breathing techniques (Anulom Vilom, Bhramari) and gentle neck, shoulder, spine, and ankle loosening exercises.',
  },
  {
    time: '7:30 AM – 8:20 AM',
    title: 'Synchronised Mass Surya Namaskar & Asanas',
    description:
      'Guided rounds of Surya Namaskar followed by foundational standing and seated postures designed for both school and college participants.',
  },
  {
    time: '8:20 AM – 8:50 AM',
    title: 'Balance, Focus & Guided Relaxation',
    description:
      'Concentration-building balancing poses, gentle stretching, and a restorative Shavasana relaxation session for mental clarity.',
  },
  {
    time: '8:50 AM – 9:15 AM',
    title: 'Wellness Pledge & Guest Remarks',
    description:
      'Collective student pledge toward daily physical activity, healthy habits, and screen-life balance.',
  },
  {
    time: '9:15 AM – 9:30 AM',
    title: 'Refreshments & Certificate Distribution',
    description:
      'Nutritious morning refreshments, hydration, and printed Participation Certificate distribution through coordinators.',
  },
] as const;

export const BRING_ITEMS = [
  'Personal yoga mat or a thick cotton dhurrie / ground sheet',
  'Comfortable track pants or modest sportswear paired with the Event T-shirt',
  'Reusable water bottle (refill stations are available across the ground)',
  'Your Registration ID (MY27-xxxxxx) and UPI transaction confirmation screenshot',
  'Light stomach — avoid heavy breakfast within 90 minutes before the session',
] as const;

export const SAFETY_RULES = [
  'Open to School students (Classes 4 to 12) and College students across all departments',
  'Parent/guardian consent is mandatory for school participants under 18',
  'Arrive at the school ground by 6:15 AM for smooth check-in and mat placement',
  'Keep the emergency contact phone number reachable throughout the morning',
  'Dedicated first-aid, hydration, and volunteer coordinator desks will be active on site',
] as const;

export const KIT_ITEMS = [
  'Official Mass Yoga Event 2027 Commemorative T-Shirt (Sizes: S, M, L, XL, XXL)',
  '2.5-Hour Instructor-Led Mass Yoga & Pranayama Session',
  'Healthy Morning Refreshments & Drinking Water Support',
  'Printed Student Participation Certificate',
  'Unique MY27-xxxxxx Registration ID for T-Shirt & Certificate Tracking',
] as const;

export const REGISTRATION_STEPS = [
  {
    step: '01',
    title: 'Pay Fee via UPI',
    description:
      'Scan the official QR code or tap Open UPI app to pay the exact registration fee and note your 12-digit UTR / transaction reference.',
  },
  {
    step: '02',
    title: 'Submit Student Details',
    description:
      'Select School or College, fill in your class or college department, pick your T-shirt size (S–XXL), and enter the UTR.',
  },
  {
    step: '03',
    title: 'Save Registration ID',
    description:
      'Copy your generated MY27-xxxxxx ID. The admin team verifies UPI payments manually and tracks T-shirt and certificate issue.',
  },
] as const;

export const SPONSOR_AREAS = [
  {
    title: 'Student T-Shirt Support',
    detail: 'Help sponsor official commemorative T-shirts for participating students.',
  },
  {
    title: 'Healthy Refreshments & Hydration',
    detail: 'Support nutritious post-session snacks and drinking water stations.',
  },
  {
    title: 'Stage, Audio & Ground Setup',
    detail: 'Enable clear audio guidance and shaded coordinator desks across the school ground.',
  },
] as const;

export const FAQ_ITEMS = [
  {
    q: 'Who can participate in Mass Yoga Event 2027?',
    a: 'Participation is open to school students (Classes 4 to 12) as well as college students. Choose School or College in the registration form to enter your class or college name and department.',
  },
  {
    q: 'What is included in the registration fee?',
    a: 'The registration fee covers the 2.5-hour guided yoga session, an official Event T-shirt (sizes S, M, L, XL, XXL for registrations submitted by the deadline), healthy morning refreshments, and a Participation Certificate.',
  },
  {
    q: 'How is the UPI payment verified?',
    a: 'After paying via the QR code or UPI app link, enter your UPI transaction reference / UTR in the registration form. The event admin team manually verifies every payment against the authorised UPI account statement.',
  },
  {
    q: 'Why should I save my MY27-xxxxxx Registration ID?',
    a: 'Your unique Registration ID is used by volunteers and administrators to verify your payment status, hand over the correct T-shirt size, and issue your Participation Certificate.',
  },
  {
    q: 'What T-shirt sizes are available and when is the registration deadline?',
    a: 'Available T-shirt sizes are S, M, L, XL, and XXL. Registrations must be submitted on or before the published registration deadline so event arrangements and T-shirt orders can be finalised on time.',
  },
  {
    q: 'Do students need to bring their own yoga mat?',
    a: 'Yes. Every participant should bring a personal yoga mat or a clean thick cotton dhurrie, along with a reusable water bottle and comfortable track pants.',
  },
  {
    q: 'Can schools and colleges register groups of students?',
    a: 'Yes. Each student needs an individual registration record with their institution, class/department, and unique Registration ID, and institutions can contact organisers for coordinated seating zones.',
  },
  {
    q: 'Are first-aid and supervision arrangements available at the venue?',
    a: 'Yes. Trained volunteers, faculty coordinators, hydration stations, and a dedicated first-aid desk will be stationed at Thamarai Matric Hr. Secondary School throughout the morning.',
  },
] as const;
