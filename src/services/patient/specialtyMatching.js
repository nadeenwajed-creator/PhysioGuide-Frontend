// Scores reported symptoms against specialties and applies the care-service rules.

// Label strings of a bilingual value or a list.
export const labels = value => typeof value === 'string'
  ? [value]
  : value && typeof value === 'object' ? Object.values(value).filter(v => typeof v === 'string') : [];
// Comparison form of a specialty name, without Arabic diacritics.
export const normalizeSpecialty = value => String(value ?? '')
  .normalize('NFKC')
  .toLocaleLowerCase()
  .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
  .replace(/[أإآ]/g, 'ا')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();
// Names a service can carry for each care category. A service named with one of
// them is a direct match; centres assign those names freely, so the catalogue in
// use (General, Musculoskeletal, Sports, Neurological, Post-Surgical, Pediatric,
// Hand, Geriatric… physiotherapy) is listed instead of one clinic's wording.
export const careCategories = {
  general: [
    'General Physiotherapy',
    'Musculoskeletal Physiotherapy',
    'Physical Therapy',
    'General Rehabilitation',
    'العلاج الطبيعي العام',
    'العلاج الطبيعي العضلي الهيكلي'
  ],
  musculoskeletal: [
    'Musculoskeletal Physiotherapy',
    'Manual Therapy',
    'Orthopedic Physiotherapy',
    'Orthopaedic Physiotherapy',
    'Sports Physiotherapy',
    'Sports Injury',
    'العلاج اليدوي',
    'العلاج الطبيعي العضلي الهيكلي',
    'العلاج الطبيعي الرياضي',
    'إصابات الرياضة'
  ],
  back: [
    'Back Pain Treatment',
    'Back Pain Physiotherapy',
    'Back & Spine',
    'Back and Spine Physiotherapy',
    'Spinal Physiotherapy',
    'Neck and Back Physiotherapy',
    'Back & Neck Pain Therapy',
    'Back and Neck Pain Therapy',
    'Neck Pain Treatment',
    'Spinal Rehabilitation',
    'علاج آلام الظهر',
    'علاج الظهر والعمود الفقري',
    'العلاج الطبيعي للرقبة والظهر',
    'علاج آلام الرقبة والظهر'
  ],
  knee: [
    'Knee Rehabilitation',
    'Knee Physiotherapy',
    'Knee Pain Treatment',
    'تأهيل الركبة',
    'علاج الركبة'
  ],
  postsurgery: [
    'Post-Surgery Rehabilitation',
    'Post-Surgery Rehab',
    'Post-Surgery Recovery',
    'Postoperative Rehabilitation',
    'Post-Surgical Rehabilitation',
    'Rehabilitation After Surgery',
    'التأهيل بعد الجراحة',
    'تأهيل ما بعد العمليات'
  ],
  persistent: [
    'Persistent Pain Physiotherapy',
    'Pain Management Physiotherapy',
    'Chronic Pain Physiotherapy',
    'Pain Management',
    'العلاج الطبيعي للألم المستمر',
    'علاج الألم المزمن'
  ],
  upperLimb: [
    'Upper Limb Physiotherapy',
    'Upper Limb Rehabilitation',
    'Manual Therapy',
    'Hand Therapy',
    'Hand Physiotherapy',
    'Shoulder Rehabilitation',
    'العلاج الطبيعي للطرف العلوي',
    'العلاج اليدوي',
    'علاج اليد',
    'تأهيل الكتف'
  ],
  lowerLimb: [
    'Lower Limb Physiotherapy',
    'Lower Limb Rehabilitation',
    'Knee Rehabilitation',
    'Knee Physiotherapy',
    'Gait Training',
    'Foot and Ankle Physiotherapy',
    'Hip Rehabilitation',
    'تأهيل الركبة',
    'العلاج الطبيعي للطرف السفلي',
    'تدريب المشي',
    'تأهيل الورك'
  ]
};

// Real centres name their services freely ("Joint Mobilization", "Cupping
// Therapy"), so a care category also collects the techniques, body areas and
// catalogue specialties that suit it. A service then keeps matching when it is
// named after the technique or filed under a broader specialty ("Sports
// Physiotherapy") instead of only when its name equals a category title.
// Pediatric care is left out on purpose: these five questions come from an adult
// pain assessment.
export const careServiceRules = {
  general: {
    specialties: ['General Physiotherapy', 'Musculoskeletal Physiotherapy', 'Geriatric Physiotherapy', 'Cardiopulmonary Physiotherapy'],
    keywords: ['general', 'joint', 'manual', 'mobility', 'massage', 'rehab', 'sport', 'exercise', 'strength', 'posture', 'cupping', 'wellness', 'assessment', 'مفاصل', 'عام', 'حجامة', 'رياضة', 'تمارين'],
  },
  musculoskeletal: {
    specialties: ['Musculoskeletal Physiotherapy', 'General Physiotherapy', 'Sports Physiotherapy', 'Sports Injury', 'Orthopedic Physiotherapy', 'Orthopaedic Physiotherapy', 'Hand Therapy', 'Geriatric Physiotherapy'],
    keywords: ['muscle', 'joint', 'manual', 'mobility', 'massage', 'rehab', 'sport', 'stretch', 'strength', 'posture', 'cupping', 'dry needling', 'taping', 'عضلي', 'مفاصل', 'رياضة', 'حجامة'],
  },
  back: {
    specialties: ['Musculoskeletal Physiotherapy', 'General Physiotherapy', 'Spinal Physiotherapy'],
    keywords: ['back', 'neck', 'spine', 'spinal', 'posture', 'sciatica', 'manual', 'joint', 'mobility', 'massage', 'ظهر', 'رقبة', 'عمود فقري', 'انزلاق', 'مفاصل'],
  },
  knee: {
    specialties: ['Musculoskeletal Physiotherapy', 'Sports Physiotherapy', 'Sports Injury', 'General Physiotherapy'],
    keywords: ['knee', 'acl', 'meniscus', 'patella', 'gait', 'joint', 'mobility', 'massage', 'ركبة', 'غضروف', 'مشي', 'مفاصل'],
  },
  postsurgery: {
    specialties: ['Post-Surgical Rehabilitation', 'Musculoskeletal Physiotherapy', 'General Physiotherapy', 'Sports Physiotherapy', 'Neurological Rehabilitation'],
    keywords: ['post surgery', 'post surgical', 'post operative', 'postoperative', 'after surgery', 'recovery', 'rehab after', 'بعد الجراحة', 'ما بعد الجراحة', 'بعد العملية'],
  },
  persistent: {
    specialties: ['Musculoskeletal Physiotherapy', 'Neurological Rehabilitation', 'General Physiotherapy', 'Geriatric Physiotherapy'],
    keywords: ['pain', 'chronic', 'persistent', 'manual', 'joint', 'mobility', 'rehab', 'massage', 'cupping', 'neuro', 'الم', 'مزمن', 'حجامة', 'مفاصل'],
  },
  upperLimb: {
    specialties: ['Hand Therapy', 'Musculoskeletal Physiotherapy', 'Sports Physiotherapy', 'Sports Injury', 'General Physiotherapy'],
    keywords: ['shoulder', 'upper limb', 'hand', 'wrist', 'elbow', 'grip', 'thumb', 'finger', 'tendon', 'carpal', 'rotator cuff', 'joint', 'manual', 'massage', 'كتف', 'يد', 'ذراع', 'مرفق', 'رسغ', 'مفاصل'],
  },
  lowerLimb: {
    specialties: ['Musculoskeletal Physiotherapy', 'Sports Physiotherapy', 'Sports Injury', 'General Physiotherapy', 'Neurological Rehabilitation'],
    keywords: ['knee', 'hip', 'leg', 'foot', 'ankle', 'heel', 'gait', 'acl', 'thigh', 'calf', 'plantar', 'ركبة', 'ورك', 'ساق', 'قدم', 'كاحل', 'مشي'],
  },
};

// Labels that name the service itself, and labels that name its specialty.
const serviceNameLabels = (service) => labels(service?.name).map(normalizeSpecialty).filter(Boolean);
const serviceSpecialtyLabels = (service) => [...labels(service?.specialty), ...labels(service?.specialtyName)]
  .map(normalizeSpecialty)
  .filter(Boolean);

// 3 = the service is named for the care category, 2 = its name mentions a
// symptom, body area or technique that suits the category, 1 = it belongs to a
// suitable specialty, 0 = unrelated. The specialty alone never scores 3, so a
// general specialty cannot make an unrelated service look like a direct match.
export function serviceMatchScore(service, specialty) {
  if (!specialty) return 0;
  const careKey = specialty.startsWith('care:') ? specialty.slice(5) : null;
  const requested = careKey ? careCategories[careKey] || [] : [specialty];
  const aliases = new Set(requested.map(normalizeSpecialty).filter(Boolean));
  const names = serviceNameLabels(service);
  const serviceSpecialties = serviceSpecialtyLabels(service);

  if (names.some((text) => aliases.has(text))) return 3;
  if (!careKey) return 0;

  const rules = careServiceRules[careKey];
  if (!rules) return 0;
  const haystack = names.join(' ');
  if (rules.keywords.some((word) => haystack.includes(normalizeSpecialty(word)))) return 2;

  const suitable = new Set([...aliases, ...rules.specialties.map(normalizeSpecialty)]);
  return [...serviceSpecialties, ...names].some((text) => suitable.has(text)) ? 1 : 0;
}

// True when a service matches the specialty at all.
export function serviceMatches(service, specialty) {
  return serviceMatchScore(service, specialty) > 0;
}

// True when one of the center's services matches the specialty.
export function centerMatchesSpecialty(center, specialty) {
  return !specialty || (center.services || []).some(service => serviceMatches(service, specialty))
    || !specialty.startsWith('care:')
    && (center.therapists || []).some(person => labels(person.specialty).some(label => normalizeSpecialty(label) === normalizeSpecialty(specialty)));
}

// Applies search, specialty, rating and care filters to the centers.
export function filterCenters(centers, {
  search = '',
  specialty = '',
  rating = '',
  price = '',
  sort = 'rating',
  savedOnly = false,
  favoriteIds = [],
  language = 'en'
} = {}) {
  // Display name of a bilingual value.
  const name = value => typeof value === 'string' ? value : value?.[language] || value?.en || value?.ar || '';
  // Lowest price among a center's assigned services.
  const lowest = center => {
    const assigned = new Set((center.therapists || []).filter(p => !specialty || labels(p.specialty).some(label => normalizeSpecialty(label) === normalizeSpecialty(specialty)))
      .flatMap(p => p.serviceIds || []));
    const prices = (center.services || []).filter(s => !specialty || serviceMatches(s, specialty) || assigned.has(s.id)).map(s => s.price)
      .filter(n => Number.isFinite(n) && n >= 0);
    return prices.length ? Math.min(...prices) : Infinity;
  };
  const query = normalizeSpecialty(search);
  return centers
    .filter(center => (!savedOnly || favoriteIds.includes(center.id))
      && normalizeSpecialty([center.name, center.city, center.address, ...(center.services || []).map(s => s.name)].flatMap(labels).join(' '))
        .includes(query)
      && centerMatchesSpecialty(center, specialty)
      && (!rating || Number.isFinite(center.rating) && center.rating >= Number(rating))
      && (!price || lowest(center) <= Number(price)))
    .sort((a, b) => sort === 'name'
      ? name(a.name).localeCompare(name(b.name), language)
      : sort === 'price' ? lowest(a) - lowest(b) : (b.rating ?? -1) - (a.rating ?? -1));
}
