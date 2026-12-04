export const budgetOptions = {
  INR: ["Under ₹10,000", "₹10,000 – ₹25,000", "₹25,000 – ₹50,000", "₹50,000 – ₹1,00,000", "₹1,00,000 – ₹2,50,000", "₹2,50,000+", "Let's discuss"],
  USD: ["Under $250", "$250 – $500", "$500 – $1,000", "$1,000 – $2,500", "$2,500 – $5,000", "$5,000+", "Let's discuss"],
} as const;
export type Currency = keyof typeof budgetOptions;
