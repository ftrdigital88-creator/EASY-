export type CurrencyCode = 'INR' | 'USD' | 'EUR';
export type TenureUnit = 'years' | 'months';

export interface EmiInput {
  principal: number;
  annualRate: number;
  tenureValue: number;
  tenureUnit: TenureUnit;
}

export interface YearlyScheduleRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  totalPaid: number;
  closingBalance: number;
}

export interface EmiResult {
  monthlyEmi: number;
  totalInterest: number;
  totalPayment: number;
  principal: number;
  totalMonths: number;
  principalPercent: number;
  interestPercent: number;
  yearlySchedule: YearlyScheduleRow[];
}

const CURRENCY_CONFIG: Record<CurrencyCode, { locale: string; symbol: string }> = {
  INR: { locale: 'en-IN', symbol: '₹' },
  USD: { locale: 'en-US', symbol: '$' },
  EUR: { locale: 'de-DE', symbol: '€' },
};

export function getCurrencySymbol(code: CurrencyCode): string {
  return CURRENCY_CONFIG[code].symbol;
}

export function formatCurrency(amount: number, currency: CurrencyCode, decimals = 0): string {
  const { locale } = CURRENCY_CONFIG[currency];
  if (!Number.isFinite(amount)) return `${getCurrencySymbol(currency)}0`;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function calculateEmi({
  principal,
  annualRate,
  tenureValue,
  tenureUnit,
}: EmiInput): EmiResult {
  const safePrincipal = Math.max(0, Number.isFinite(principal) ? principal : 0);
  const safeRate = Math.max(0, Number.isFinite(annualRate) ? annualRate : 0);
  const totalMonths = Math.max(
    1,
    Math.round(tenureUnit === 'years' ? tenureValue * 12 : tenureValue),
  );

  if (safePrincipal === 0) {
    return {
      monthlyEmi: 0,
      totalInterest: 0,
      totalPayment: 0,
      principal: 0,
      totalMonths,
      principalPercent: 100,
      interestPercent: 0,
      yearlySchedule: [],
    };
  }

  const monthlyRate = safeRate / 12 / 100;

  let monthlyEmi: number;
  if (monthlyRate === 0) {
    monthlyEmi = safePrincipal / totalMonths;
  } else {
    const factor = Math.pow(1 + monthlyRate, totalMonths);
    monthlyEmi = (safePrincipal * monthlyRate * factor) / (factor - 1);
  }

  const totalPayment = monthlyEmi * totalMonths;
  const totalInterest = Math.max(0, totalPayment - safePrincipal);
  const principalPercent = totalPayment > 0 ? (safePrincipal / totalPayment) * 100 : 100;
  const interestPercent = 100 - principalPercent;

  // Build year-by-year amortization breakdown
  const yearlySchedule: YearlyScheduleRow[] = [];
  let balance = safePrincipal;
  let yearPrincipal = 0;
  let yearInterest = 0;

  for (let month = 1; month <= totalMonths; month++) {
    const interestForMonth = balance * monthlyRate;
    let principalForMonth = monthlyEmi - interestForMonth;

    // Guard final installment rounding
    if (month === totalMonths || principalForMonth > balance) {
      principalForMonth = balance;
    }

    balance = Math.max(0, balance - principalForMonth);
    yearPrincipal += principalForMonth;
    yearInterest += interestForMonth;

    if (month % 12 === 0 || month === totalMonths) {
      yearlySchedule.push({
        year: Math.ceil(month / 12),
        principalPaid: yearPrincipal,
        interestPaid: yearInterest,
        totalPaid: yearPrincipal + yearInterest,
        closingBalance: balance,
      });
      yearPrincipal = 0;
      yearInterest = 0;
    }
  }

  return {
    monthlyEmi,
    totalInterest,
    totalPayment,
    principal: safePrincipal,
    totalMonths,
    principalPercent,
    interestPercent,
    yearlySchedule,
  };
}
