export type CategoryKey = 
  | 'FOOD_DINING'
  | 'SHOPPING'
  | 'TRANSPORTATION'
  | 'BILLS_UTILITIES'
  | 'ENTERTAINMENT'
  | 'HEALTHCARE'
  | 'TRAVEL'
  | 'PERSONAL_CARE'
  | 'EDUCATION'
  | 'GIFTS_DONATIONS'
  | 'INCOME'
  | 'TRANSFER'
  | 'OTHER';

export interface CategoryDefinition {
  name: string;
  subcategories: string[];
  icon?: string;
  color?: string;
}

export const CATEGORIES: Record<CategoryKey, CategoryDefinition> = {
  FOOD_DINING: {
    name: 'Food & Dining',
    subcategories: ['Restaurants', 'Fast Food', 'Groceries', 'Coffee Shops', 'Bars', 'Food Delivery'],
    icon: '🍽️',
    color: '#FFCDAB' // Peach
  },
  SHOPPING: {
    name: 'Shopping',
    subcategories: ['Online', 'Clothing', 'Electronics', 'Home', 'General Retail'],
    icon: '🛍️',
    color: '#D99EB0' // Pink
  },
  TRANSPORTATION: {
    name: 'Transportation',
    subcategories: ['Gas', 'Public Transport', 'Car Maintenance'],
    icon: '🚗',
    color: '#81B4B8' // Teal
  },
  BILLS_UTILITIES: {
    name: 'Bills & Utilities',
    subcategories: ['Electricity', 'Internet', 'Phone', 'Insurance', 'Rent'],
    icon: '💡',
    color: '#FFE8BD' // Cream
  },
  ENTERTAINMENT: {
    name: 'Entertainment',
    subcategories: ['Streaming', 'Movies', 'Games', 'Events', 'Subscriptions', 'Hobbies'],
    icon: '🎬',
    color: '#A591BF' // Lavender
  },
  HEALTHCARE: {
    name: 'Healthcare',
    subcategories: ['Doctor', 'Pharmacy', 'Medical Equipment', 'Insurance'],
    icon: '🏥',
    color: '#D99EB0' // Pink
  },
  TRAVEL: {
    name: 'Travel',
    subcategories: ['Flights', 'Hotels', 'Car Rental', 'Travel Agencies', 'Vacation'],
    icon: '✈️',
    color: '#81B4B8' // Teal
  },
  PERSONAL_CARE: {
    name: 'Personal Care',
    subcategories: [ 'Gym',  'Clothing Care'],
    icon: '💅',
    color: '#D99EB0' // Pink
  },
  EDUCATION: {
    name: 'Education',
    subcategories: ['Tuition', 'Books', 'Courses', 'Supplies', 'Software'],
    icon: '📚',
    color: '#A591BF' // Lavender
  },
  GIFTS_DONATIONS: {
    name: 'Gifts & Donations',
    subcategories: ['Gifts', 'Charity', 'Tips'],
    icon: '🎁',
    color: '#FFCDAB' // Peach
  },
  INCOME: {
    name: 'Income',
    subcategories: ['Salary', 'Investment', 'Refund', 'Other Income'],
    icon: '💰',
    color: '#81B4B8' // Teal
  },
  TRANSFER: {
    name: 'Transfer',
    subcategories: ['Bank Transfer',  'PayPal', 'Other'],
    icon: '🔄',
    color: '#FFE8BD' // Cream
  },
  OTHER: {
    name: 'Other',
    subcategories: ['Uncategorized', 'Fees'],
    icon: '📦',
    color: '#A591BF' // Lavender
  }
};

export function getCategoryName(key: CategoryKey): string {
  return CATEGORIES[key]?.name || 'Other';
}

export function getAllCategoryNames(): string[] {
  return Object.values(CATEGORIES).map(cat => cat.name);
}

export function getCategoryByKey(key: CategoryKey): CategoryDefinition | undefined {
  return CATEGORIES[key];
}

export function getCategoryKeyByName(name: string): CategoryKey | undefined {
  const entry = Object.entries(CATEGORIES).find(
    ([_, def]) => def.name === name
  );
  return entry ? (entry[0] as CategoryKey) : undefined;
}

export function getSubcategories(categoryName: string): string[] {
  const category = Object.values(CATEGORIES).find(
    cat => cat.name === categoryName
  );
  return category?.subcategories || [];
}

