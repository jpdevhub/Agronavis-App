import type { Scheme } from './types';

/**
 * Stands in for the API. Terms are as each scheme publishes them; dates are
 * the season window, which moves year to year and is the first thing that
 * will go stale. Treat anything here as needing a source before it is shown
 * as advice.
 */
export const SCHEMES: Scheme[] = [
  {
    id: 'pmfby',
    name: 'Crop insurance',
    fullName: 'Pradhan Mantri Fasal Bima Yojana',
    summary: 'Covers a failed crop from sowing to harvest, and after it in some cases.',
    category: 'insurance',
    farmerShare: '1.5% of the sum insured for rabi, 2% for kharif',
    closesOn: '2026-12-31',
    eligibility: [
      'Any farmer growing a notified crop in a notified area',
      'Sharecroppers and tenant farmers, with proof of the land they sow',
    ],
    documents: ['Aadhaar', 'Bank passbook', 'Land record or tenancy proof', 'Sowing certificate'],
    officialUrl: 'https://pmfby.gov.in/',
  },
  {
    id: 'pmkisan',
    name: 'Income support',
    fullName: 'PM Kisan Samman Nidhi',
    summary: '₹6,000 a year, paid in three instalments straight to the bank account.',
    category: 'income',
    farmerShare: null,
    closesOn: null,
    eligibility: ['Landholding farmer families', 'Subject to the published exclusions'],
    documents: ['Aadhaar', 'Bank account details', 'Land record'],
    officialUrl: 'https://pmkisan.gov.in/',
  },
  {
    id: 'kcc',
    name: 'Kisan Credit Card',
    fullName: 'Kisan Credit Card',
    summary: 'Short-term credit for inputs, at a subsidised rate when repaid on time.',
    category: 'credit',
    farmerShare: 'Interest from 4% a year with the prompt-repayment subvention',
    closesOn: null,
    eligibility: ['Owner cultivators', 'Tenant farmers, oral lessees and sharecroppers'],
    documents: ['Aadhaar', 'Land record', 'Passport photograph'],
    officialUrl: 'https://www.myscheme.gov.in/schemes/kcc',
  },
  {
    id: 'shc',
    name: 'Soil Health Card',
    fullName: 'Soil Health Card Scheme',
    summary: 'A free soil test and a fertiliser recommendation for your plot.',
    category: 'subsidy',
    farmerShare: null,
    closesOn: null,
    eligibility: ['Any farmer with cultivable land'],
    documents: ['Aadhaar', 'Land record'],
    officialUrl: 'https://soilhealth.dac.gov.in/',
  },
];
