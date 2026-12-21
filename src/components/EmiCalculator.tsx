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
  calculateEmi,
  formatCurrency,
  getCurrencySymbol,
  type CurrencyCode,
  type TenureUnit,
} from '../lib/emi';

interface EmiCalculatorProps {
  onUseInCalculator: (value: number) => void;
  onSaveToHistory: (expression: string, formattedResult: string, rawResult: string) => void;
}

const CURRENCY_DEFAULTS: Record<
  CurrencyCode,
  { amount: number; sliderMax: number; step: number }
> = {
  INR: { amount: 1000000, sliderMax: 10000000, step: 50000 },
  USD: { amount: 25000, sliderMax: 500000, step: 1000 },
  EUR: { amount: 25000, sliderMax: 500000, step: 1000 },
};

export function EmiCalculator({
  onUseInCalculator,
  onSaveToHistory,
}: EmiCalculatorProps) {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [principalText, setPrincipalText] = useState('1000000');
  const [rateText, setRateText] = useState('8.5');
  const [tenureUnit, setTenureUnit] = useState<TenureUnit>('years');
  const [tenureText, setTenureText] = useState('10');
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

  const principal = Math.max(0, Number(principalText) || 0);
  const annualRate = Math.min(50, Math.max(0, Number(rateText) || 0));
  const tenureValue = Math.max(1, Number(tenureText) || 1);

  const result = useMemo(
    () =>
      calculateEmi({
        principal,
        annualRate,
        tenureValue,
        tenureUnit,
      }),
    [principal, annualRate, tenureValue, tenureUnit],
  );

  const sliderConfig = CURRENCY_DEFAULTS[currency];
  const symbol = getCurrencySymbol(currency);

  const handleCurrencyChange = (next: CurrencyCode) => {
    if (next === currency) return;
    setCurrency(next);
    setPrincipalText(String(CURRENCY_DEFAULTS[next].amount));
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

  const handleCopyEmi = async () => {
    const rawRounded = String(Math.round(result.monthlyEmi));
    try {
      await navigator.clipboard.writeText(rawRounded);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSave = () => {
    if (principal <= 0) return;
    const unitShort = tenureUnit === 'years' ? 'yr' : 'mo';
    const label = `EMI: ${formatCurrency(principal, currency)} @ ${annualRate}% · ${tenureValue} ${unitShort}`;
    const formatted = `${formatCurrency(result.monthlyEmi, currency)}/mo`;
    onSaveToHistory(label, formatted, String(Math.round(result.monthlyEmi * 100) / 100));

    setSavedNotice(true);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const sliderPrincipalMax = Math.max(sliderConfig.sliderMax, principal);
  const tenureMax = tenureUnit === 'years' ? 30 : 360;
  const sliderTenureMax = Math.max(tenureMax, tenureValue);

  const sliderClass =
    'w-full h-1.5 rounded-full appearance-none cursor-pointer bg-[#e2e5ea] dark:bg-[#2a2f36] accent-[#d9480f] dark:accent-[#e8590c]';

  const inputBoxClass =
    'w-full h-11 rounded-lg bg-[#f2f4f7] dark:bg-[#121417] border border-transparent focus:border-[#d9480f] dark:focus:border-[#e8590c] focus:outline-none px-3 font-mono text-[15px] font-medium text-[#171a1f] dark:text-[#eef0f2] tabular-nums transition-colors';

  return (
    <div className="flex flex-col gap-6">
      {/* Main 2-column EMI Instrument */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-6 lg:gap-8 items-stretch">
        {/* Left: Inputs Card */}
        <section
          aria-label="Loan parameters"
          className="bg-white dark:bg-[#171a1e] border border-[#e2e5ea] dark:border-[#262a30] rounded-2xl p-5 sm:p-6 flex flex-col gap-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:shadow-none"
        >
          {/* Loan Amount */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="emi-principal"
                className="text-[14px] font-medium text-[#374151] dark:text-[#d0d6dd]"
              >
                Loan amount
              </label>

              <div
                className="inline-flex items-center p-0.5 rounded-md bg-[#eef0f3] dark:bg-[#21252b]"
                role="group"
                aria-label="Currency"
              >
                {(['INR', 'USD', 'EUR'] as CurrencyCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => handleCurrencyChange(code)}
                    className={`px-2 py-0.5 text-[12px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      currency === code
                        ? 'bg-white text-[#171a1f] dark:bg-[#111315] dark:text-[#eef0f2] shadow-xs'
                        : 'text-[#6c7480] hover:text-[#171a1f] dark:text-[#8b949e] dark:hover:text-[#eef0f2]'
                    }`}
                  >
                    {getCurrencySymbol(code)}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[15px] text-[#6c7480] dark:text-[#868e98] pointer-events-none">
                {symbol}
              </span>
              <input
                id="emi-principal"
                type="number"
                inputMode="decimal"
                min={0}
                step={sliderConfig.step}
                value={principalText}
                onChange={(e) => setPrincipalText(e.target.value)}
                className={`${inputBoxClass} pl-8`}
              />
            </div>

            <input
              type="range"
              aria-label="Loan amount slider"
              min={0}
              max={sliderPrincipalMax}
              step={sliderConfig.step}
              value={Math.min(principal, sliderPrincipalMax)}
              onChange={(e) => setPrincipalText(e.target.value)}
              className={sliderClass}
            />
            <div className="flex items-center justify-between text-[11px] font-mono text-[#7a828e] dark:text-[#78808b] tabular-nums">
              <span>{formatCurrency(0, currency)}</span>
              <span>{formatCurrency(sliderPrincipalMax, currency)}</span>
            </div>
          </div>

          {/* Interest Rate */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="emi-rate"
                className="text-[14px] font-medium text-[#374151] dark:text-[#d0d6dd]"
              >
                Interest rate (% per year)
              </label>
              <span className="font-mono text-[13px] font-medium text-[#171a1f] dark:text-[#eef0f2] tabular-nums">
                {annualRate.toFixed(annualRate % 1 === 0 ? 0 : 1)}%
              </span>
            </div>

            <div className="relative">
              <input
                id="emi-rate"
                type="number"
                inputMode="decimal"
                min={0}
                max={50}
                step={0.1}
                value={rateText}
                onChange={(e) => setRateText(e.target.value)}
                className={`${inputBoxClass} pr-8`}
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[14px] text-[#6c7480] dark:text-[#868e98] pointer-events-none">
                %
              </span>
            </div>

            <input
              type="range"
              aria-label="Interest rate slider"
              min={0}
              max={30}
              step={0.1}
              value={Math.min(annualRate, 30)}
              onChange={(e) => setRateText(e.target.value)}
              className={sliderClass}
            />
            <div className="flex items-center justify-between text-[11px] font-mono text-[#7a828e] dark:text-[#78808b] tabular-nums">
              <span>0%</span>
              <span>30%</span>
            </div>
          </div>

          {/* Loan Tenure */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="emi-tenure"
                className="text-[14px] font-medium text-[#374151] dark:text-[#d0d6dd]"
              >
                Loan tenure
              </label>

              <div
                className="inline-flex items-center p-0.5 rounded-md bg-[#eef0f3] dark:bg-[#21252b]"
                role="group"
                aria-label="Tenure unit"
              >
                <button
                  type="button"
                  onClick={() => handleTenureUnitChange('years')}
                  className={`px-2.5 py-0.5 text-[12px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    tenureUnit === 'years'
                      ? 'bg-white text-[#171a1f] dark:bg-[#111315] dark:text-[#eef0f2] shadow-xs'
                      : 'text-[#6c7480] hover:text-[#171a1f] dark:text-[#8b949e] dark:hover:text-[#eef0f2]'
                  }`}
                >
                  Years
                </button>
                <button
                  type="button"
                  onClick={() => handleTenureUnitChange('months')}
                  className={`px-2.5 py-0.5 text-[12px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    tenureUnit === 'months'
                      ? 'bg-white text-[#171a1f] dark:bg-[#111315] dark:text-[#eef0f2] shadow-xs'
                      : 'text-[#6c7480] hover:text-[#171a1f] dark:text-[#8b949e] dark:hover:text-[#eef0f2]'
                  }`}
                >
                  Months
                </button>
              </div>
            </div>

            <input
              id="emi-tenure"
              type="number"
              inputMode="numeric"
              min={1}
              max={tenureUnit === 'years' ? 50 : 600}
              step={1}
              value={tenureText}
              onChange={(e) => setTenureText(e.target.value)}
              className={inputBoxClass}
            />

            <input
              type="range"
              aria-label="Loan tenure slider"
              min={1}
              max={sliderTenureMax}
              step={1}
              value={Math.min(Math.round(tenureValue), sliderTenureMax)}
              onChange={(e) => setTenureText(e.target.value)}
              className={sliderClass}
            />
            <div className="flex items-center justify-between text-[11px] font-mono text-[#7a828e] dark:text-[#78808b] tabular-nums">
              <span>1 {tenureUnit === 'years' ? 'yr' : 'mo'}</span>
              <span>
                {sliderTenureMax} {tenureUnit === 'years' ? 'yrs' : 'mos'}
              </span>
            </div>
          </div>
        </section>

        {/* Right: Results Card */}
        <section
          aria-label="EMI summary"
          className="bg-white dark:bg-[#171a1e] border border-[#e2e5ea] dark:border-[#262a30] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:shadow-none"
        >
          <div className="flex flex-col gap-5">
            {/* Primary Readout Well */}
            <div className="bg-[#f2f4f7] dark:bg-[#121417] rounded-xl px-4 py-4 sm:px-5 sm:py-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-[#6c7480] dark:text-[#868e98]">
                  Monthly EMI
                </span>

                <button
                  type="button"
                  onClick={handleCopyEmi}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#6c7480] hover:text-[#171a1f] dark:text-[#868e98] dark:hover:text-[#eef0f2] transition-colors cursor-pointer whitespace-nowrap shrink-0 px-1.5 py-0.5 -mr-1 rounded"
                  aria-label="Copy monthly EMI"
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
                {formatCurrency(result.monthlyEmi, currency)}
              </div>

              <div className="mt-1.5 text-[12px] text-[#7a828e] dark:text-[#7c848e] tabular-nums">
                {result.totalMonths} monthly {result.totalMonths === 1 ? 'payment' : 'payments'}
              </div>
            </div>

            {/* Proportion Bar */}
            <div className="flex flex-col gap-2">
              <div
                className="w-full h-2.5 rounded-full overflow-hidden flex bg-[#e9ecef] dark:bg-[#23272d]"
                role="img"
                aria-label={`Principal ${result.principalPercent.toFixed(1)} percent, Interest ${result.interestPercent.toFixed(1)} percent`}
              >
                <div
                  className="h-full bg-[#171a1f] dark:bg-[#eef0f2] transition-all duration-200"
                  style={{ width: `${Math.max(0, Math.min(100, result.principalPercent))}%` }}
                />
                <div
                  className="h-full bg-[#d9480f] dark:bg-[#e8590c] transition-all duration-200"
                  style={{ width: `${Math.max(0, Math.min(100, result.interestPercent))}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[12px] text-[#5f6672] dark:text-[#9aa2ac] tabular-nums">
                <span>Principal {result.principalPercent.toFixed(1)}%</span>
                <span>Interest {result.interestPercent.toFixed(1)}%</span>
              </div>
            </div>

            {/* Clean Unboxed Breakdown Rows */}
            <dl className="divide-y divide-[#eceef1] dark:divide-[#23272d]">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[13px] text-[#5f6672] dark:text-[#9aa2ac] flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-[2px] bg-[#171a1f] dark:bg-[#eef0f2]" />
                  Principal amount
                </dt>
                <dd className="font-mono text-[14px] font-medium text-[#171a1f] dark:text-[#eef0f2] tabular-nums">
                  {formatCurrency(result.principal, currency)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[13px] text-[#5f6672] dark:text-[#9aa2ac] flex items-center gap-2">
                  <span className="inline-block w-2 h-2 rounded-[2px] bg-[#d9480f] dark:bg-[#e8590c]" />
                  Total interest
                </dt>
                <dd className="font-mono text-[14px] font-medium text-[#171a1f] dark:text-[#eef0f2] tabular-nums">
                  {formatCurrency(result.totalInterest, currency)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-[13px] font-medium text-[#171a1f] dark:text-[#eef0f2]">
                  Total payment
                </dt>
                <dd className="font-mono text-[15px] font-semibold text-[#171a1f] dark:text-[#eef0f2] tabular-nums">
                  {formatCurrency(result.totalPayment, currency)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onUseInCalculator(Math.round(result.monthlyEmi * 100) / 100)}
              disabled={principal <= 0}
              className="flex-1 h-11 px-4 rounded-xl bg-[#d9480f] hover:bg-[#c2410c] disabled:opacity-40 text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Use in Calculator</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={principal <= 0}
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

      {/* Collapsible Year-by-Year Amortization Schedule */}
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
                Yearly repayment schedule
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
              <table className="w-full min-w-[520px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#e2e5ea] dark:border-[#262a30] text-[12px] font-medium text-[#6c7480] dark:text-[#868e98]">
                    <th className="py-2.5 pr-4">Year</th>
                    <th className="py-2.5 px-3 text-right">Principal paid</th>
                    <th className="py-2.5 px-3 text-right">Interest paid</th>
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
