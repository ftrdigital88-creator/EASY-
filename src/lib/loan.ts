import type { CurrencyCode, TenureUnit } from './emi';

export type LoanPresetId = 'home' | 'car' | 'personal' | 'education';

export interface LoanPreset {
  id: LoanPresetId;
  label: string;
  assetPrice: Record<CurrencyCode, number>;
  downPaymentPercent: number;
  annualRate: number;
  tenureYears: number;
  processingFeePercent: number;
}

export const LOAN_PRESETS: LoanPreset[] = [
  {
    id: 'home',
    label: 'Home',
    assetPrice: { INR: 5000000, USD: 350000, EUR: 320000 },
    downPaymentPercent: 20,
    annualRate: 8.5,
    tenureYears: 20,
    processingFeePercent: 0.5,
  },
  {
    id: 'car',
    label: 'Car',
    assetPrice: { INR: 1000000, USD: 32000, EUR: 30000 },
    downPaymentPercent: 15,
    annualRate: 9.2,
    tenureYears: 5,
    processingFeePercent: 1.0,
  },
  {
    id: 'personal',
    label: 'Personal',
    assetPrice: { INR: 500000, USD: 15000, EUR: 15000 },
    downPaymentPercent: 0,
    annualRate: 12.5,
    tenureYears: 3,
    processingFeePercent: 1.5,
  },
  {
    id: 'education',
    label: 'Education',
    assetPrice: { INR: 1500000, USD: 50000, EUR: 40000 },
    downPaymentPercent: 10,
    annualRate: 9.5,
    tenureYears: 10,
    processingFeePercent: 0.5,
  },
];

export interface LoanInput {
  assetPrice: number;
  downPayment: number;
  annualRate: number;
  tenureValue: number;
  tenureUnit: TenureUnit;
  processingFeePercent: number;
  extraMonthlyPayment: number;
}

export interface LoanScheduleRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  extraPaid: number;
  totalPaid: number;
  closingBalance: number;
}

export interface LoanResult {
  loanAmount: number;
  downPayment: number;
  processingFee: number;
  baseMonthlyEmi: number;
  effectiveMonthlyOutflow: number;
  baseTotalInterest: number;
  totalInterest: number;
  totalCost: number;
  baseMonths: number;
  actualMonths: number;
  interestSaved: number;
  monthsSaved: number;
  payoffDateLabel: string;
  principalPercent: number;
  interestPercent: number;
  feePercent: number;
  yearlySchedule: LoanScheduleRow[];
}

function simulatePayoff(
  principal: number,
  monthlyRate: number,
  baseEmi: number,
  extraMonthly: number,
  maxMonths: number,
): {
  months: number;
  totalInterest: number;
  yearlySchedule: LoanScheduleRow[];
} {
  let balance = principal;
  let totalInterest = 0;
  let months = 0;

  const yearlySchedule: LoanScheduleRow[] = [];
  let yearPrincipal = 0;
  let yearInterest = 0;
  let yearExtra = 0;

  // Cap loop safely
  const limit = Math.max(maxMonths + 12, 600);

  while (balance > 0.01 && months < limit) {
    months += 1;
    const interestForMonth = balance * monthlyRate;
    let scheduledPrincipal = baseEmi - interestForMonth;

    if (scheduledPrincipal < 0) {
      scheduledPrincipal = 0;
    }

    let extraForMonth = Math.max(0, extraMonthly);

    if (scheduledPrincipal + extraForMonth >= balance) {
      if (scheduledPrincipal >= balance) {
        scheduledPrincipal = balance;
        extraForMonth = 0;
      } else {
        extraForMonth = balance - scheduledPrincipal;
      }
    }

    balance = Math.max(0, balance - scheduledPrincipal - extraForMonth);
    totalInterest += interestForMonth;

    yearPrincipal += scheduledPrincipal;
    yearInterest += interestForMonth;
    yearExtra += extraForMonth;

    if (months % 12 === 0 || balance <= 0.01) {
      yearlySchedule.push({
        year: Math.ceil(months / 12),
        principalPaid: yearPrincipal,
        interestPaid: yearInterest,
        extraPaid: yearExtra,
        totalPaid: yearPrincipal + yearInterest + yearExtra,
        closingBalance: balance,
      });
      yearPrincipal = 0;
      yearInterest = 0;
      yearExtra = 0;
    }
  }

  return { months, totalInterest, yearlySchedule };
}

function formatPayoffDate(monthsFromNow: number): string {
  if (monthsFromNow <= 0) return '—';
  const target = new Date();
  target.setDate(1);
  target.setMonth(target.getMonth() + monthsFromNow);
  return target.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function calculateLoan({
  assetPrice,
  downPayment,
  annualRate,
  tenureValue,
  tenureUnit,
  processingFeePercent,
  extraMonthlyPayment,
}: LoanInput): LoanResult {
  const safeAsset = Math.max(0, Number.isFinite(assetPrice) ? assetPrice : 0);
  const safeDown = Math.min(safeAsset, Math.max(0, Number.isFinite(downPayment) ? downPayment : 0));
  const loanAmount = Math.max(0, safeAsset - safeDown);

  const safeRate = Math.max(0, Number.isFinite(annualRate) ? annualRate : 0);
  const safeFeePct = Math.max(0, Number.isFinite(processingFeePercent) ? processingFeePercent : 0);
  const safeExtra = Math.max(0, Number.isFinite(extraMonthlyPayment) ? extraMonthlyPayment : 0);
  const baseMonths = Math.max(
    1,
    Math.round(tenureUnit === 'years' ? tenureValue * 12 : tenureValue),
  );

  const processingFee = (loanAmount * safeFeePct) / 100;

  if (loanAmount === 0) {
    return {
      loanAmount: 0,
      downPayment: safeDown,
      processingFee: 0,
      baseMonthlyEmi: 0,
      effectiveMonthlyOutflow: 0,
      baseTotalInterest: 0,
      totalInterest: 0,
      totalCost: 0,
      baseMonths,
      actualMonths: 0,
      interestSaved: 0,
      monthsSaved: 0,
      payoffDateLabel: '—',
      principalPercent: 100,
      interestPercent: 0,
      feePercent: 0,
      yearlySchedule: [],
    };
  }

  const monthlyRate = safeRate / 12 / 100;
  let baseMonthlyEmi: number;
  if (monthlyRate === 0) {
    baseMonthlyEmi = loanAmount / baseMonths;
  } else {
    const factor = Math.pow(1 + monthlyRate, baseMonths);
    baseMonthlyEmi = (loanAmount * monthlyRate * factor) / (factor - 1);
  }

  const baseTotalInterest = Math.max(0, baseMonthlyEmi * baseMonths - loanAmount);
  const sim = simulatePayoff(loanAmount, monthlyRate, baseMonthlyEmi, safeExtra, baseMonths);

  const actualMonths = sim.months;
  const totalInterest = sim.totalInterest;
  const totalCost = loanAmount + totalInterest + processingFee;

  const interestSaved = Math.max(0, baseTotalInterest - totalInterest);
  const monthsSaved = Math.max(0, baseMonths - actualMonths);

  const principalPercent = totalCost > 0 ? (loanAmount / totalCost) * 100 : 100;
  const interestPercent = totalCost > 0 ? (totalInterest / totalCost) * 100 : 0;
  const feePercent = Math.max(0, 100 - principalPercent - interestPercent);

  return {
    loanAmount,
    downPayment: safeDown,
    processingFee,
    baseMonthlyEmi,
    effectiveMonthlyOutflow: baseMonthlyEmi + safeExtra,
    baseTotalInterest,
    totalInterest,
    totalCost,
    baseMonths,
    actualMonths,
    interestSaved,
    monthsSaved,
    payoffDateLabel: formatPayoffDate(actualMonths),
    principalPercent,
    interestPercent,
    feePercent,
    yearlySchedule: sim.yearlySchedule,
  };
}

export function formatDurationShort(totalMonths: number): string {
  const yrs = Math.floor(totalMonths / 12);
  const mos = totalMonths % 12;
  if (yrs > 0 && mos > 0) return `${yrs}y ${mos}m`;
  if (yrs > 0) return `${yrs} ${yrs === 1 ? 'yr' : 'yrs'}`;
  return `${mos} ${mos === 1 ? 'mo' : 'mos'}`;
}
