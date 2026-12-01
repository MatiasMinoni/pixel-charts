export interface Channel {
  name: string
  visitors: number
  leads: number
  /** 0 for channels without paid spend. */
  costPerLead: number
}

/** Channels of the reference recording, per range. */
export const channelsByRange: Record<string, Channel[]> = {
  '7d': [
    { name: 'Organic search', visitors: 7836, leads: 99, costPerLead: 0 },
    { name: 'Google Ads', visitors: 5071, leads: 72, costPerLead: 38.79 },
    { name: 'LinkedIn Ads', visitors: 2535, leads: 46, costPerLead: 40.91 },
    { name: 'Referral', visitors: 1844, leads: 28, costPerLead: 0 },
    { name: 'Newsletter', visitors: 1153, leads: 24, costPerLead: 10.13 },
    { name: 'Instagram', visitors: 2996, leads: 20, costPerLead: 39.5 },
    { name: 'X.com', visitors: 1616, leads: 9, costPerLead: 44.12 }
  ],
  '30d': [
    { name: 'Organic search', visitors: 32_364, leads: 394, costPerLead: 0 },
    { name: 'Google Ads', visitors: 20_941, leads: 288, costPerLead: 41.41 },
    { name: 'LinkedIn Ads', visitors: 10_471, leads: 183, costPerLead: 43.92 },
    { name: 'Referral', visitors: 7615, leads: 113, costPerLead: 0 },
    { name: 'Newsletter', visitors: 4759, leads: 95, costPerLead: 10.92 },
    { name: 'Instagram', visitors: 12_374, leads: 81, costPerLead: 41.6 },
    { name: 'X.com', visitors: 6663, leads: 34, costPerLead: 45.76 }
  ],
  '90d': [
    { name: 'Organic search', visitors: 91_718, leads: 1076, costPerLead: 0 },
    { name: 'Google Ads', visitors: 59_347, leads: 787, costPerLead: 42.78 },
    { name: 'LinkedIn Ads', visitors: 29_673, leads: 500, costPerLead: 45.37 },
    { name: 'Referral', visitors: 21_581, leads: 308, costPerLead: 0 },
    { name: 'Newsletter', visitors: 13_488, leads: 261, costPerLead: 11.21 },
    { name: 'Instagram', visitors: 35_069, leads: 222, costPerLead: 43.86 },
    { name: 'X.com', visitors: 18_860, leads: 92, costPerLead: 47.9 }
  ]
}
