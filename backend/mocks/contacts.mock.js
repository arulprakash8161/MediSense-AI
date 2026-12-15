// Configurable mock emergency contacts keyed by patient_id.
// Note: Do not initiate real emergency calls during development testing.
export const mockEmergencyContacts = {
  'patient-001': {
    patient_id: 'patient-001',
    caregiver: {
      name: 'Karthik Sundaram',
      phone: '+919840100002',
      available: true,
    },
    family: {
      name: 'Lakshmi Narayanan (Daughter)',
      phone: '+919840100003',
      available: true,
    },
    ambulance: {
      name: 'Emergency Ambulance',
      phone: '108',
      available: true,
    },
  },
  'patient-002': {
    patient_id: 'patient-002',
    caregiver: {
      name: 'Divya Ramanathan',
      phone: '+919840200002',
      available: true,
    },
    family: {
      name: 'Arjun Iyer (Son)',
      phone: '+919840200003',
      available: true,
    },
    ambulance: {
      name: 'Emergency Ambulance',
      phone: '108',
      available: true,
    },
  },
};
