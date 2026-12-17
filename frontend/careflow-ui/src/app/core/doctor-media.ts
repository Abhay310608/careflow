export interface DoctorVisualProfile {
  photo: string | null;
  wing: string;
  experience: string;
  bio: string;
}

const DOCTOR_PROFILES: Array<{ match: string; profile: DoctorVisualProfile }> = [
  {
    match: 'asha',
    profile: {
      photo: '/images/doc-asha-sharma.jpg',
      wing: 'Wing B · Cardiac Care Suite',
      experience: '12+ yrs experience',
      bio: 'Preventive cardiology, ECG screening, hypertension management, and comprehensive heart wellness.'
    }
  },
  {
    match: 'neha',
    profile: {
      photo: '/images/doc-neha-singh.jpg',
      wing: 'Wing A · Dermatology Clinic',
      experience: '9+ yrs experience',
      bio: 'Clinical dermatology, skin allergy evaluation, acne care, and non-invasive skin diagnostics.'
    }
  },
  {
    match: 'arjun',
    profile: {
      photo: '/images/doc-arjun-mehta.jpg',
      wing: 'Wing A · Primary Care Hub',
      experience: '15+ yrs experience',
      bio: 'Primary care consultations, chronic condition follow-ups, fever clinics, and preventive checkups.'
    }
  },
  {
    match: 'rahul',
    profile: {
      photo: '/images/doc-rahul-verma.jpg',
      wing: 'Wing C · Neuro & Diagnostics',
      experience: '11+ yrs experience',
      bio: 'Migraine and headache clinics, nerve conduction evaluation, sleep and neuro-wellness consultations.'
    }
  }
];

export function getDoctorVisual(fullName: string): DoctorVisualProfile {
  const lower = (fullName || '').toLowerCase();
  const found = DOCTOR_PROFILES.find(item => lower.includes(item.match));
  return found?.profile ?? {
    photo: null,
    wing: 'Main Clinic Wing',
    experience: 'Verified Specialist',
    bio: 'Scheduled outpatient clinic consultation with digital queue token tracking.'
  };
}

export function getDoctorInitials(fullName: string): string {
  const parts = (fullName || '').replace(/^dr\.?\s+/i, '').trim().split(/\s+/);
  return parts.slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('') || 'DR';
}
