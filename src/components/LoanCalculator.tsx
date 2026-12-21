import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
} from 'lucide-react';
import {
  formatCurrency,
  getCurrencySymbol,
  type CurrencyCode,
  type TenureUnit,
} from '../lib/emi';
import {
  LOAN_PRESETS,
  calculateLoan,
  formatDurationShort,
  type LoanPresetId,
} from '../lib/loan';

interface LoanCalculatorProps {
  onUseInCalculator: (value: number) => void;
  onSaveToHistory: (expression: string, formattedResult: string, rawResult: string) => void;
}

const SLIDER_CAPS: Record<CurrencyCode, { assetMax: number; assetStep: number; extraMax: number; extraStep: number }> = {
  INR: { assetMax: 20000000, assetStep: 100000, extraMax: 100000, extraStep: 1000 },
  USD: { assetMax: 1000000, assetStep: 5000, extraMax: 5000, extraStep: 100 },
  EUR: { assetMax: 1000000, assetStep: 5000, extraMax: 5000, extraStep: 100 },
};

export function LoanCalculator({
  onUseInCalculator,
  onSaveToHistory,
}: LoanCalculatorProps) {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [activePreset, setActivePreset] = useState<LoanPresetId>('home');
  const [assetPriceText, setAssetPriceText] = useState('5000000');
  const [downPaymentText, setDownPaymentText] = useState('1000000');
  const [rateText, setRateText] = useState('8.5');
  const [tenureUnit, setTenureUnit] = useState<TenureUnit>('years');
  const [tenureText, setTenureText] = useState('20');
  const [feePercentText, setFeePercentText] = useState('0.5');
  const [extraMonthlyText, setExtraMonthlyText] = useState('0');
  const [showSchedule, setShowSchedule] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const copyTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const assetPrice = Math.max(0, Number(assetPriceText) || 0);
  const downPayment = Math.min(assetPrice, Math.max(0, Number(downPaymentText) || 0));
  const annualRate = Math.min(50, Math.max(0, Number(rateText) || 0));
  const tenureValue = Math.max(1, Number(tenureText) || 1);
  const processingFeePercent = Math.min(10, Math.max(0, Number(feePercentText) || 0));
  const extraMonthlyPayment = Math.max(0, Number(extraMonthlyText) || 0);

  const result = useMemo(
    () =>
      calculateLoan({
        assetPrice,
        downPayment,
        annualRate,
        tenureValue,
        tenureUnit,
        processingFeePercent,
        extraMonthlyPayment,
      }),
    [
      assetPrice,
      downPayment,
      annualRate,
      tenureValue,
      tenureUnit,
      processingFeePercent,
      extraMonthlyPayment,
    ],
  );

  const symbol = getCurrencySymbol(currency);
  const caps = SLIDER_CAPS[currency];
  const downPct = assetPrice > 0 ? Math.round((downPayment / assetPrice) * 1000) / 10 : 0;

  const applyPreset = (presetId: LoanPresetId, targetCurrency: CurrencyCode = currency) => {
    const preset = LOAN_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const price = preset.assetPrice[targetCurrency];
    const dp = Math.round((price * preset.downPaymentPercent) / 100);

    setActivePreset(presetId);
    setAssetPriceText(String(price));
    setDownPaymentText(String(dp));
    setRateText(String(preset.annualRate));
    setTenureUnit('years');
    setTenureText(String(preset.tenureYears));
    setFeePercentText(String(preset.processingFeePercent));
    setExtraMonthlyText('0');
  };

  const handleCurrencyChange = (next: CurrencyCode) => {
    if (next === currency) return;
    setCurrency(next);
    applyPreset(activePreset, next);
  };

  const handleTenureUnitChange = (nextUnit: TenureUnit) => {
    if (nextUnit === tenureUnit) return;
    const current = Number(tenureText) || 1;
    const converted =
      nextUnit === 'months'
        ? Math.max(1, Math.round(current * 12))
        : Math.max(1, Math.round((current / 12) * 10) / 10);
    setTenureUnit(nextUnit);
    setTenureText(String(converted));
  };

  const handleCopyPayment = async () => {
    const value = String(Math.round(result.effectiveMonthlyOutflow));
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSave = () => {
    if (result.loanAmount <= 0) return;
    const presetLabel = LOAN_PRESETS.find((p) => p.id === activePreset)?.label ?? 'Loan';
    const unitShort = tenureUnit === 'years' ? 'yr' : 'mo';
    const extraSuffix =
      extraMonthlyPayment > 0 ? ` + ${formatCurrency(extraMonthlyPayment, currency)} extra` : '';
    const expr = `${presetLabel} Loan: ${formatCurrency(result.loanAmount, currency)} @ ${annualRate}% · ${tenureValue} ${unitShort}${extraSuffix}`;
    const formatted = `${formatCurrency(result.effectiveMonthlyOutflow, currency)}/mo`;
    const raw = String(Math.round(result.effectiveMonthlyOutflow * 100) / 100);
    onSaveToHistory(expr, formatted, raw);

    setSavedNotice(true);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const inputClass =
    'w-full h-10 rounded-lg bg-[#f2f4f7] dark:bg-[#121417] border border-transparent focus:border-[#d9480f] dark:focus:border-[#e8590c] focus:outline-none px-3 font-mono text-[14px] font-medium text-[#171a1f] dark:text-[#eef0f2] tabular-nums transition-colors';

  const sliderClass =
    'w-full h-1.5 rounded-full appearance-none cursor-pointer bg-[#e2e5ea] dark:bg-[#2a2f36] accent-[#d9480f] dark:accent-[#e8590c]';

  const sliderAssetMax = Math.max(caps.assetMax, assetPrice);
  const sliderExtraMax = Math.max(caps.extraMax, extraMonthlyPayment);

  return (
    <div className="flex flex-col gap-6">
      {/* Preset Bar & Currency */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#e7eaee] dark:bg-[#1b1f25] overflow-x-auto max-w-full"
          role="group"
          aria-label="Loan type presets"
        >
          {LOAN_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`px-3 py-1 text-[12px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activePreset === preset.id
                  ? 'bg-white text-[#171a1f] dark:bg-[#111315] dark:text-[#eef0f2] shadow-xs'
                  : 'text-[#5f6672] hover:text-[#171a1f] dark:text-[#9aa2ac] dark:hover:text-[#eef0f2]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div
          className="inline-flex items-center p-1 rounded-lg bg-[#e7eaee] dark:bg-[#1b1f25]"
          role="group"
          aria-label="Currency"
        >
          {(['INR', 'USD', 'EUR'] as CurrencyCode[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => handleCurrencyChange(code)}
              className={`px-2.5 py-1 text-[12px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                currency === code
                  ? 'bg-white text-[#171a1f] dark:bg-[#111315] dark:text-[#eef0f2] shadow-xs'
                  : 'text-[#5f6672] hover:text-[#171a1f] dark:text-[#9aa2ac] dark:hover:text-[#eef0f2]'
              }`}
            >
              {getCurrencySymbol(code)}
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-6 lg:gap-8 items-stretch">
        {/* Left: Inputs Card */}
        <section
          aria-label="Loan details"
          className="bg-white dark:bg-[#171a1e] border border-[#e2e5ea] dark:border-[#262a30] rounded-2xl p-5 sm:p-6 flex flex-col gap-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:shadow-none"
        >
          {/* Total Amount / Asset Price */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="loan-asset-price"
                className="text-[13px] font-medium text-[#374151] dark:text-[#d0d6dd]"
              >
                Total price / loan value
              </label>
              <span className="text-[12px] font-mono text-[#6c7480] dark:text-[#868e98] tabular-nums">
                Financed: {formatCurrency(result.loanAmount, currency)}
              </span>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[14px] text-[#6c7480] dark:text-[#868e98] pointer-events-none">
                {symbol}
              </span>
              <input
                id="loan-asset-price"
                type="number"
                inputMode="decimal"
                min={0}
                step={caps.assetStep}
                value={assetPriceText}
                onChange={(e) => setAssetPriceText(e.target.value)}
                className={`${inputClass} pl-8`}
              />
            </div>
            <input
              type="range"
              aria-label="Total price slider"
              min={0}
              max={sliderAssetMax}
              step={caps.assetStep}
              value={Math.min(assetPrice, sliderAssetMax)}
              onChange={(e) => setAssetPriceText(e.target.value)}
              className={sliderClass}
            />
          </div>

          {/* Down Payment & Processing Fee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="loan-down-payment"
                  className="text-[13px] font-medium text-[#374151] dark:text-[#d0d6dd]"
                >
                  Down payment
                </label>
                <span className="text-[11px] font-mono text-[#7a828e] dark:text-[#78808b] tabular-nums">
                  {downPct}%
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[14px] text-[#6c7480] dark:text-[#868e98] pointer-events-none">
                  {symbol}
                </span>
                <input
                  id="loan-down-payment"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={assetPrice}
                  step={caps.assetStep / 2}
                  value={downPaymentText}
                  onChange={(e) => setDownPaymentText(e.target.value)}
                  className={`${inputClass} pl-8`}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="loan-fee"
                  className="text-[13px] font-medium text-[#374151] dark:text-[#d0d6dd]"
                >
                  Processing fee
                </label>
                <span className="text-[11px] font-mono text-[#7a828e] dark:text-[#78808b] tabular-nums">
                  {formatCurrency(result.processingFee, currency)}
                </span>
              </div>
              <div className="relative">
                <input
                  id="loan-fee"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={10}
                  step={0.1}
                  value={feePercentText}
                  onChange={(e) => setFeePercentText(e.target.value)}
                  className={`${inputClass} pr-8`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[13px] text-[#6c7480] dark:text-[#868e98] pointer-events-none">
                  %
                </span>
              </div>
            </div>
          </div>

          {/* Interest Rate & Tenure */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="loan-rate"
                className="text-[13px] font-medium text-[#374151] dark:text-[#d0d6dd]"
              >
                Interest rate (% / yr)
              </label>
              <div className="relative">
                <input
                  id="loan-rate"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={50}
                  step={0.1}
                  value={rateText}
                  onChange={(e) => setRateText(e.target.value)}
                  className={`${inputClass} pr-8`}
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[13px] text-[#6c7480] dark:text-[#868e98] pointer-events-none">
                  %
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="loan-tenure"
                  className="text-[13px] font-medium text-[#374151] dark:text-[#d0d6dd]"
                >
                  Tenure
                </label>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => handleTenureUnitChange('years')}
                    className={`cursor-pointer transition-colors ${
                      tenureUnit === 'years'
                        ? 'text-[#d9480f] dark:text-[#f0652f] underline underline-offset-4'
                        : 'text-[#6c7480] hover:text-[#171a1f] dark:text-[#8b949e] dark:hover:text-[#eef0f2]'
                    }`}
                  >
                    Years
                  </button>
                  <span className="text-[#c4c9d0] dark:text-[#3d434c]" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => handleTenureUnitChange('months')}
                    className={`cursor-pointer transition-colors ${
                      tenureUnit === 'months'
                        ? 'text-[#d9480f] dark:text-[#f0652f] underline underline-offset-4'
                        : 'text-[#6c7480] hover:text-[#171a1f] dark:text-[#8b949e] dark:hover:text-[#eef0f2]'
                    }`}
                  >
                    Months
                  </button>
                </div>
              </div>
              <input
                id="loan-tenure"
                type="number"
                inputMode="numeric"
                min={1}
                max={tenureUnit === 'years' ? 50 : 600}
                step={1}
                value={tenureText}
                onChange={(e) => setTenureText(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {/* Optional Extra Monthly Prepayment */}
          <div className="pt-4 border-t border-[#eceef1] dark:border-[#23272d] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="loan-extra"
                className="text-[13px] font-medium text-[#374151] dark:text-[#d0d6dd]"
              >
                Extra monthly payment (optional)
              </label>
              {result.interestSaved > 0 && (
                <span className="text-[12px] font-medium text-[#15803d] dark:text-[#4ade80] tabular-nums">
                  Saves {formatCurrency(result.interestSaved, currency)}
                </span>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[14px] text-[#6c7480] dark:text-[#868e98] pointer-events-none">
                {symbol}
              </span>
              <input
                id="loan-extra"
                type="number"
                inputMode="decimal"
                min={0}
                step={caps.extraStep}
                value={extraMonthlyText}
                onChange={(e) => setExtraMonthlyText(e.target.value)}
                className={`${inputClass} pl-8`}
              />
            </div>
            <input
              type="range"
              aria-label="Extra monthly payment slider"
              min={0}
              max={sliderExtraMax}
              step={caps.extraStep}
              value={Math.min(extraMonthlyPayment, sliderExtraMax)}
              onChange={(e) => setExtraMonthlyText(e.target.value)}
              className={sliderClass}
            />
          </div>
        </section>

        {/* Right: Results Card */}
        <section
          aria-label="Loan cost summary"
          className="bg-white dark:bg-[#171a1e] border border-[#e2e5ea] dark:border-[#262a30] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:shadow-none"
        >
          <div className="flex flex-col gap-4">
            {/* Primary Readout Well */}
            <div className="bg-[#f2f4f7] dark:bg-[#121417] rounded-xl px-4 py-4 sm:px-5 sm:py-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[#6c7480] dark:text-[#868e98]">
                  {extraMonthlyPayment > 0 ? 'Monthly payment (with extra)' : 'Monthly payment'}
                </span>

                <button
                  type="button"
                  onClick={handleCopyPayment}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#6c7480] hover:text-[#171a1f] dark:text-[#868e98] dark:hover:text-[#eef0f2] transition-colors cursor-pointer whitespace-nowrap shrink-0 px-1.5 py-0.5 -mr-1 rounded"
                  aria-label="Copy monthly payment"
                >
                  {copied ? (
                    <>
                      <Check
                        className="w-3.5 h-3.5 text-[#15803d] dark:text-[#4ade80]"
                        strokeWidth={2.2}
                      />
                      <span className="text-[#15803d] dark:text-[#4ade80]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.8} />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div
                className="mt-2 font-mono text-[32px] sm:text-[36px] font-medium tracking-[-0.025em] text-[#14171a] dark:text-[#f4f6f8] tabular-nums leading-tight break-all"
                aria-live="polite"
              >
                {formatCurrency(result.effectiveMonthlyOutflow, currency)}
              </div>

              <div className="mt-1.5 text-[12px] text-[#7a828e] dark:text-[#7c848e] flex items-center flex-wrap gap-1.5 tabular-nums">
                <span>Payoff: {result.payoffDateLabel}</span>
                {result.actualMonths > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatDurationShort(result.actualMonths)}</span>
                  </>
                )}
              </div>
            </div>

            {/* Prepayment Savings Summary (only shown when extra payment > 0) */}
            {extraMonthlyPayment > 0 && result.monthsSaved > 0 && (
              <div className="py-2.5 px-3.5 rounded-lg bg-[#ecfdf3] dark:bg-[#13251a] flex items-center justify-between gap-3 text-[13px]">
                <span className="text-[#166534] dark:text-[#86efac] font-medium">
                  Prepayment saves
                </span>
                <span className="font-mono font-semibold text-[#15803d] dark:text-[#4ade80] tabular-nums whitespace-nowrap">
                  {formatCurrency(result.interestSaved, currency)} · {formatDurationShort(result.monthsSaved)}
                </span>
              </div>
            )}

            {/* Cost Proportion Bar */}
            <div className="flex flex-col gap-2">
              <div
                className="w-full h-2.5 rounded-full overflow-hidden flex bg-[#e9ecef] dark:bg-[#23272d]"
                role="img"
                aria-label={`Principal ${result.principalPercent.toFixed(1)} percent, Interest ${result.interestPercent.toFixed(1)} percent, Fees ${result.feePercent.toFixed(1)} percent`}
              >
                <div
                  className="h-full bg-[#171a1f] dark:bg-[#eef0f2] transition-all duration-200"
                  style={{ width: `${Math.max(0, Math.min(100, result.principalPercent))}%` }}
                />
                <div
                  className="h-full bg-[#d9480f] dark:bg-[#e8590c] transition-all duration-200"
                  style={{ width: `${Math.max(0, Math.min(100, result.interestPercent))}%` }}
                />
                {result.feePercent > 0 && (
                  <div
                    className="h-full bg-[#8a94a3] dark:bg-[#6e7785] transition-all duration-200"
                    style={{ width: `${Math.max(0, Math.min(100, result.feePercent))}%` }}
                  />
                )}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#5f6672] dark:text-[#9aa2ac] tabular-nums">
                <span>Principal {result.principalPercent.toFixed(1)}%</span>
                <span>Interest {result.interestPercent.toFixed(1)}%</span>
                <span>Fees {result.feePercent.toFixed(1)}%</span>
              </div>
            </div>

            {/* Unboxed Breakdown Rows */}
            <dl className="divide-y divide-[#eceef1] dark:divide-[#23272d]">
              <div className="py-2 flex items-center justify-between gap-4">
                <dt className="text-[13px] text-[#5f6672] dark:text-[#9aa2ac] flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-[2px] bg-[#171a1f] dark:bg-[#eef0f2]" />
                  Loan amount
                </dt>
                <dd className="font-mono text-[14px] font-medium text-[#171a1f] dark:text-[#eef0f2] tabular-nums">
                  {formatCurrency(result.loanAmount, currency)}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <dt className="text-[13px] text-[#5f6672] dark:text-[#9aa2ac] flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-[2px] bg-[#d9480f] dark:bg-[#e8590c]" />
                  Total interest
                </dt>
                <dd className="font-mono text-[14px] font-medium text-[#171a1f] dark:text-[#eef0f2] tabular-nums">
                  {formatCurrency(result.totalInterest, currency)}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <dt className="text-[13px] text-[#5f6672] dark:text-[#9aa2ac] flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-[2px] bg-[#8a94a3] dark:bg-[#6e7785]" />
                  Processing fee
                </dt>
                <dd className="font-mono text-[14px] font-medium text-[#171a1f] dark:text-[#eef0f2] tabular-nums">
                  {formatCurrency(result.processingFee, currency)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[13px] font-medium text-[#171a1f] dark:text-[#eef0f2]">
                  Total loan cost
                </dt>
                <dd className="font-mono text-[15px] font-semibold text-[#171a1f] dark:text-[#eef0f2] tabular-nums">
                  {formatCurrency(result.totalCost, currency)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onUseInCalculator(Math.round(result.effectiveMonthlyOutflow * 100) / 100)}
              disabled={result.loanAmount <= 0}
              className="flex-1 h-11 px-4 rounded-xl bg-[#d9480f] hover:bg-[#c2410c] disabled:opacity-40 text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Use in Calculator</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={result.loanAmount <= 0}
              className="h-11 px-4 rounded-xl bg-[#eef0f3] hover:bg-[#e2e5ea] disabled:opacity-40 text-[#171a1f] dark:bg-[#22262c] dark:hover:bg-[#2a2f36] dark:text-[#eef0f2] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {savedNotice ? (
                <>
                  <Check className="w-4 h-4 text-[#15803d] dark:text-[#4ade80]" strokeWidth={2.2} />
                  <span>Saved</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-4 h-4" strokeWidth={1.85} />
                  <span>Save</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      {/* Collapsible Yearly Payoff Schedule */}
      {result.yearlySchedule.length > 0 && (
        <section className="border-t border-[#e2e5ea] dark:border-[#262a30] pt-4">
          <button
            type="button"
            onClick={() => setShowSchedule((prev) => !prev)}
            className="w-full flex items-center justify-between gap-4 py-2 text-left cursor-pointer group"
            aria-expanded={showSchedule}
          >
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-[15px] font-semibold tracking-tight text-[#171a1f] dark:text-[#eef0f2]">
                Yearly payoff schedule
              </h2>
              <span className="text-[12px] text-[#6b7280] dark:text-[#8b949e] tabular-nums">
                {result.yearlySchedule.length}{' '}
                {result.yearlySchedule.length === 1 ? 'year' : 'years'}
              </span>
            </div>

            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#5f6672] group-hover:text-[#171a1f] dark:text-[#9aa2ac] dark:group-hover:text-[#eef0f2] transition-colors whitespace-nowrap shrink-0">
              {showSchedule ? (
                <>
                  Hide
                  <ChevronUp className="w-4 h-4" strokeWidth={2} />
                </>
              ) : (
                <>
                  Show
                  <ChevronDown className="w-4 h-4" strokeWidth={2} />
                </>
              )}
            </span>
          </button>

          {showSchedule && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e2e5ea] dark:border-[#262a30] text-[12px] font-medium text-[#6c7480] dark:text-[#868e98]">
                    <th className="py-2.5 pr-4">Year</th>
                    <th className="py-2.5 px-3 text-right">Principal paid</th>
                    <th className="py-2.5 px-3 text-right">Interest paid</th>
                    {extraMonthlyPayment > 0 && (
                      <th className="py-2.5 px-3 text-right">Extra paid</th>
                    )}
                    <th className="py-2.5 px-3 text-right">Total paid</th>
                    <th className="py-2.5 pl-3 text-right">Remaining balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceef1] dark:divide-[#22262c] font-mono text-[13px] tabular-nums">
                  {result.yearlySchedule.map((row) => (
                    <tr
                      key={row.year}
                      className="text-[#171a1f] dark:text-[#e4e7eb] hover:bg-[#eceef1]/60 dark:hover:bg-[#1c2026]/60 transition-colors"
                    >
                      <td className="py-2.5 pr-4 font-sans text-[13px] font-medium text-[#495057] dark:text-[#b7bec7]">
                        Year {row.year}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {formatCurrency(row.principalPaid, currency)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#d9480f] dark:text-[#f0652f]">
                        {formatCurrency(row.interestPaid, currency)}
                      </td>
                      {extraMonthlyPayment > 0 && (
                        <td className="py-2.5 px-3 text-right text-[#15803d] dark:text-[#4ade80]">
                          {formatCurrency(row.extraPaid, currency)}
                        </td>
                      )}
                      <td className="py-2.5 px-3 text-right">
                        {formatCurrency(row.totalPaid, currency)}
                      </td>
                      <td className="py-2.5 pl-3 text-right text-[#5f6672] dark:text-[#9aa2ac]">
                        {formatCurrency(row.closingBalance, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
