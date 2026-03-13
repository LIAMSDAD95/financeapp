import { CATEGORIES, getAllCategoryNames } from './categories';

export interface CategoryResult {
  category: string;
  subcategory?: string;
  confidence: number;
  source: 'rules' | 'cache' | 'llm' | 'user';
  reasoning?: string;
}

// Merchant patterns for rule-based matching (French-focused)
const MERCHANT_PATTERNS: Record<string, {
  patterns: RegExp[];
  merchants: string[];
  subcategory?: string;
}> = {
  'Food & Dining': {
    patterns: [
      /boulangerie/i,
      /patisserie/i,
      /boulanger/i,
      /restaurant/i,
      /café/i,
      /cafe/i,
      /brasserie/i,
      /bistrot/i,
      /bistro/i,
      /crêperie/i,
      /creperie/i,
      /pizzeria/i,
      /kebab/i,
      /kebaberie/i,
      /sushi/i,
      /traiteur/i,
      /charcuterie/i,
      /fromagerie/i,
      /épicerie/i,
      /epicerie/i,
      /supermarché/i,
      /supermarche/i,
      /hypermarche/i,
      /carrefour/i,
      /leclerc/i,
      /auchan/i,
      /monoprix/i,
      /casino/i,
      /intermarché/i,
      /intermarche/i,
      /franprix/i,
      /u express/i,
      /deliveroo/i,
      /ubereats/i,
      /just eat/i,
      /livraison/i,
      /commande/i,
      /repas/i,
      /déjeuner/i,
      /dejeuner/i,
      /dîner/i,
      /diner/i,
      /petit déjeuner/i,
      /petit dejeuner/i,
      /sandwich/i,
      /fast food/i,
      /resto/i,
      /alimentation/i,
      /snack/i,
    ],
    merchants: [
      'CARREFOUR',
      'LECLERC',
      'AUCHAN',
      'MONOPRIX',
      'CASINO',
      'INTERMARCHE',
      'FRANPRIX',
      'U EXPRESS',
      'DELIVEROO',
      'JUST EAT',
      'FLUNCH',
      'QUICK',
      'PAUL',
      'BRIOCHE DOREE',
      'MC DONALDS',
      'MCDONALDS',
      'KFC',
      'BURGER KING',
      'DOMINOS',
      'PIZZA HUT',
      'SUBWAY',
      'STARBUCKS',
      'UBER EATS',
    ],
  },
  'Shopping': {
    patterns: [
      /amazon/i,
      /fnac/i,
      /darty/i,
      /leroy merlin/i,
      /castorama/i,
      /bricorama/i,
      /decathlon/i,
      /go sport/i,
      /intersport/i,
      /zara/i,
      /h&m/i,
      /primark/i,
      /celio/i,
      /jules/i,
      /kiabi/i,
      /camaieu/i,
      /promod/i,
      /pimkie/i,
      /galeries lafayette/i,
      /printemps/i,
      /bazar/i,
      /magasin/i,
      /boutique/i,
      /achat/i,
      /shopping/i,
      /retail/i,
    ],
    merchants: [
      'AMAZON',
      'FNAC',
      'DARTY',
      'LEROY MERLIN',
      'CASTORAMA',
      'BRICORAMA',
      'DECATHLON',
      'GO SPORT',
      'INTERSPORT',
      'ZARA',
      'H&M',
      'PRIMARK',
      'CELIO',
      'JULES',
      'KIABI',
      'GALERIES LAFAYETTE',
      'PRINTEMPS',
      'IKEA',
    ],
  },
  'Transportation': {
    patterns: [
      /total/i,
      /esso/i,
      /shell/i,
      /bp/i,
      /agip/i,
      /elf/i,
      /station service/i,
      /carburant/i,
      /essence/i,
      /diesel/i,
      /uber/i,
      /bolt/i,
      /heetch/i,
      /taxi/i,
      /parking/i,
      /parcmètre/i,
      /parcmetre/i,
      /metro/i,
      /métro/i,
      /ratp/i,
      /rer/i,
      /tram/i,
      /tramway/i,
      /bus/i,
      /autobus/i,
      /train/i,
      /sncf/i,
      /tgv/i,
      /ter/i,
      /péage/i,
      /peage/i,
      /toll/i,
      /autoroute/i,
    ],
    merchants: [
      'TOTAL',
      'ESSO',
      'SHELL',
      'BP',
      'AGIP',
      'ELF',
      'UBER',
      'BOLT',
      'HEETCH',
      'SNCF',
      'RATP',
    ],
  },
  'Bills & Utilities': {
    patterns: [
      /edf/i,
      /engie/i,
      /total direct énergie/i,
      /total direct energie/i,
      /électricité/i,
      /electricite/i,
      /gaz/i,
      /eau/i,
      /veolia/i,
      /suez/i,
      /lyonnaise des eaux/i,
      /orange/i,
      /sfr/i,
      /bouygues/i,
      /free/i,
      /sosh/i,
      /red/i,
      /b&you/i,
      /prixtel/i,
      /internet/i,
      /fibre/i,
      /box/i,
      /facture/i,
      /abonnement/i,
      /loyer/i,
      /rent/i,
      /crédit/i,
      /credit/i,
      /prêt/i,
      /pret/i,
      /assurance/i,
      /insurance/i,
      /mutuelle/i,
    ],
    merchants: [
      'EDF',
      'ENGIE',
      'TOTAL DIRECT ENERGIE',
      'VEOLIA',
      'SUEZ',
      'LYONNAISE DES EAUX',
      'ORANGE',
      'SFR',
      'BOUYGUES',
      'FREE',
      'SOSH',
      'RED',
    ],
  },
  'Entertainment': {
    patterns: [
      /netflix/i,
      /spotify/i,
      /disney\s*plus/i,
      /amazon prime/i,
      /canal\+/i,
      /canal plus/i,
      /canalplus/i,
      /bein sport/i,
      /dazn/i,
      /youtube premium/i,
      /apple music/i,
      /deezer/i,
      /qobuz/i,
      /tidal/i,
      /steam/i,
      /playstation/i,
      /xbox/i,
      /nintendo/i,
      /ubisoft/i,
      /cinema/i,
      /cinéma/i,
      /gaumont/i,
      /ugc/i,
      /mk2/i,
      /pathe/i,
      /kinepolis/i,
      /concert/i,
      /spectacle/i,
      /théâtre/i,
      /theatre/i,
      /ticket/i,
      /billet/i,
      /streaming/i,
    ],
    merchants: [
      'NETFLIX',
      'SPOTIFY',
      'DISNEY',
      'AMAZON PRIME',
      'CANAL+',
      'CANAL PLUS',
      'BEIN SPORT',
      'DAZN',
      'YOUTUBE',
      'APPLE MUSIC',
      'DEEZER',
      'STEAM',
      'PLAYSTATION',
      'XBOX',
      'NINTENDO',
      'UBISOFT',
      'GAUMONT',
      'UGC',
      'MK2',
      'PATHE',
      'KINEPOLIS',
    ],
  },
  'Healthcare': {
    patterns: [
      /pharmacie/i,
      /pharmacy/i,
      /parapharmacie/i,
      /docteur/i,
      /doctor/i,
      /médecin/i,
      /medecin/i,
      /dentiste/i,
      /dentist/i,
      /hôpital/i,
      /hopital/i,
      /hospital/i,
      /clinique/i,
      /clinic/i,
      /laboratoire/i,
      /laboratory/i,
      /analyse/i,
      /radiologie/i,
      /optique/i,
      /opticien/i,
      /orthodontiste/i,
      /kinésithérapeute/i,
      /kinesitherapeute/i,
      /ostéopathe/i,
      /osteopathe/i,
      /prescription/i,
      /ordonnance/i,
      /médicament/i,
      /medicament/i,
      /mutuelle/i,
      /ameli/i,
      /cpam/i,
    ],
    merchants: [
      'PHARMACIE',
      'PARAPHARMACIE',
      'AMELI',
      'CPAM',
    ],
  },
  'Travel': {
    patterns: [
      /air france/i,
      /easyjet/i,
      /ryanair/i,
      /vueling/i,
      /transavia/i,
      /volotea/i,
      /booking/i,
      /expedia/i,
      /airbnb/i,
      /abritel/i,
      /gîtes de france/i,
      /gites de france/i,
      /location/i,
      /location vacances/i,
      /hotel/i,
      /hôtel/i,
      /ibis/i,
      /accor/i,
      /mercure/i,
      /novotel/i,
      /location voiture/i,
      /rent a car/i,
      /europcar/i,
      /hertz/i,
      /avis/i,
      /sixt/i,
      /voyage/i,
      /travel/i,
      /vacances/i,
      /vacation/i,
      /séjour/i,
      /sejour/i,
      /réservation/i,
      /reservation/i,
    ],
    merchants: [
      'AIR FRANCE',
      'EASYJET',
      'RYANAIR',
      'VUELING',
      'TRANSAVIA',
      'VOLOTEA',
      'BOOKING',
      'EXPEDIA',
      'AIRBNB',
      'ABRITEL',
      'GITES DE FRANCE',
      'IBIS',
      'ACCOR',
      'MERCURE',
      'NOVOTEL',
      'EUROPCAR',
      'HERTZ',
      'AVIS',
      'SIXT',
    ],
  },
  'Personal Care': {
    patterns: [
      /coiffeur/i,
      /coiffeuse/i,
      /salon/i,
      /hairdresser/i,
      /barber/i,
      /spa/i,
      /massage/i,
      /esthétique/i,
      /esthetique/i,
      /beauté/i,
      /beaute/i,
      /beauty/i,
      /cosmétique/i,
      /cosmetique/i,
      /parfumerie/i,
      /salle de sport/i,
      /fitness/i,
      /gym/i,
      /basic fit/i,
      /keepcool/i,
      /fitness park/i,
      /neoness/i,
    ],
    merchants: [
      'BASIC FIT',
      'KEEPCOOL',
      'FITNESS PARK',
      'NEONESS',
    ],
  },
  'Education': {
    patterns: [
      /université/i,
      /universite/i,
      /university/i,
      /école/i,
      /ecole/i,
      /school/i,
      /collège/i,
      /college/i,
      /lycée/i,
      /lycee/i,
      /cours/i,
      /course/i,
      /formation/i,
      /training/i,
      /livre/i,
      /book/i,
      /manuel/i,
      /textbook/i,
      /fournitures/i,
      /supplies/i,
      /scolaire/i,
      /education/i,
      /éducation/i,
      /apprentissage/i,
      /learning/i,
    ],
    merchants: [],
  },
  'Gifts & Donations': {
    patterns: [
      /don/i,
      /donation/i,
      /charité/i,
      /charite/i,
      /charity/i,
      /cadeau/i,
      /gift/i,
      /pourboire/i,
      /tip/i,
      /gofundme/i,
      /kickstarter/i,
      /ulule/i,
    ],
    merchants: [
      'GOFUNDME',
      'KICKSTARTER',
      'ULULE',
    ],
  },
  'Income': {
    patterns: [
      /salaire/i,
      /salary/i,
      /paye/i,
      /payroll/i,
      /virement/i,
      /transfer/i,
      /versement/i,
      /payment/i,
      /remboursement/i,
      /refund/i,
      /reimbursement/i,
      /débit/i,
      /debit/i,
      /crédit/i,
      /credit/i,
      /revenu/i,
      /income/i,
      /pension/i,
      /allocation/i,
      /indemnité/i,
      /indemnite/i,
    ],
    merchants: [],
  },
  'Transfer': {
    patterns: [
      /virement/i,
      /transfer/i,
      /virement bancaire/i,
      /virement sepa/i,
      /sepa/i,
      /paypal/i,
      /lydia/i,
      /paylib/i,
      /swile/i,
      /lunchr/i,
      /transferwise/i,
      /wise/i,
      /revolut/i,
      /n26/i,
      /orange bank/i,
      /boursorama/i,
      /fortuneo/i,
      /prélèvement/i,
      /prelevement/i,
      /prélèvement automatique/i,
      /prelevement automatique/i,
      /prélèvement sepa/i,
      /prelevement sepa/i,
    ],
    merchants: [
      'PAYPAL',
      'LYDIA',
      'PAYLIB',
      'SWILE',
      'LUNCHR',
      'TRANSFERWISE',
      'WISE',
      'REVOLUT',
      'N26',
      'ORANGE BANK',
      'BOURSORAMA',
      'FORTUNEO',
    ],
  },
};

/**
 * Normalizes transaction description for pattern matching
 * Removes dates, numbers, special characters, and normalizes whitespace
 */
export function normalizeDescription(description: string): string {
  if (!description) return '';
  
  return description
    // Remove dates (DD/MM/YY, DD-MM-YY, etc.)
    .replace(/\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4}/g, '')
    // Remove transaction IDs and reference numbers (4+ digits)
    .replace(/\b\d{4,}\b/g, '')
    // Remove special characters except spaces
    .replace(/[^\w\s]/g, ' ')
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .toUpperCase()
    .trim();
}

/**
 * Rule-based categorization (fast, free, no API calls)
 * Tries exact merchant matches first, then pattern matches
 */
export function categorizeByRules(description: string, amount: number): CategoryResult | null {
  if (!description) return null;
  
  const normalized = normalizeDescription(description);
  
  // Check exact merchant matches first (highest confidence)
  for (const [category, config] of Object.entries(MERCHANT_PATTERNS)) {
    const exactMatch = config.merchants.find(merchant => 
      normalized.includes(merchant)
    );
    
    if (exactMatch) {
      return {
        category,
        subcategory: config.subcategory,
        confidence: 0.95,
        source: 'rules',
        reasoning: `Matched merchant: ${exactMatch}`
      };
    }
    
    // Check pattern matches
    const patternMatch = config.patterns.find(pattern => pattern.test(normalized));
    if (patternMatch) {
      return {
        category,
        subcategory: config.subcategory,
        confidence: 0.85,
        source: 'rules',
        reasoning: `Matched pattern: ${patternMatch}`
      };
    }
  }
  
  // Amount-based heuristics
  if (amount > 0) {
    // Large positive amounts are likely income
    if (amount > 1000) {
      return {
        category: 'Income',
        subcategory: 'Other Income',
        confidence: 0.6,
        source: 'rules',
        reasoning: 'Large positive amount suggests income'
      };
    }
  } else if (amount < 0) {
    // Very small negative amounts might be fees
    if (Math.abs(amount) < 5) {
      return {
        category: 'Other',
        subcategory: 'Fees',
        confidence: 0.5,
        source: 'rules',
        reasoning: 'Small amount suggests fee'
      };
    }
  }
  
  return null;
}

/**
 * Get all merchant patterns for a specific category
 */
export function getMerchantPatterns(category: string): {
  patterns: RegExp[];
  merchants: string[];
} | null {
  const config = MERCHANT_PATTERNS[category];
  if (!config) return null;
  
  return {
    patterns: config.patterns,
    merchants: config.merchants
  };
}

/**
 * Check if a description matches any known merchant pattern
 */
export function hasKnownMerchant(description: string): boolean {
  const normalized = normalizeDescription(description);
  
  for (const config of Object.values(MERCHANT_PATTERNS)) {
    // Check exact merchant match
    if (config.merchants.some(merchant => normalized.includes(merchant))) {
      return true;
    }
    
    // Check pattern match
    if (config.patterns.some(pattern => pattern.test(normalized))) {
      return true;
    }
  }
  
  return false;
}

