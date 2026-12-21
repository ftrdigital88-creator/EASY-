import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, History, Moon, Sun } from 'lucide-react';
import { CalculatorKeypad } from './components/CalculatorKeypad';
import { EmiCalculator } from './components/EmiCalculator';
import { HistoryTape } from './components/HistoryTape';
import { LoanCalculator } from './components/LoanCalculator';
import {
  applyPercent,
  evaluateTokens,
  formatExpression,
  formatNumericString,
  hasPendingOperation,
  isOperator,
  numberToRawString,
  type HistoryEntry,
  type Operator,
} from './lib/calculator';

type CalculatorMode = 'standard' | 'emi' | 'loan';

const HISTORY_STORAGE_KEY = 'calculator-history-v1';
const THEME_STORAGE_KEY = 'calculator-theme-v1';
const MODE_STORAGE_KEY = 'calculator-mode-v1';
const MAX_HISTORY_ITEMS = 50;
const MAX_OPERAND_LENGTH = 15;

function loadInitialHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialDark(): boolean {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore storage errors
  }
  return false;
}

function loadInitialMode(): CalculatorMode {
  try {
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === 'emi' || saved === 'loan') return saved;
  } catch {
    // ignore storage errors
  }
  return 'standard';
}

export default function App() {
  const [mode, setMode] = useState<CalculatorMode>(loadInitialMode);
  const [tokens, setTokens] = useState<string[]>([]);
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [lastExpression, setLastExpression] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(loadInitialHistory);
  const [isDark, setIsDark] = useState<boolean>(loadInitialDark);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);

  const pressTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // Persist history
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // ignore storage errors
    }
  }, [history]);

  // Persist active mode
  useEffect(() => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
  }, [mode]);

  // Cleanup timers
  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) window.clearTimeout(pressTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const flashKey = useCallback((keyId: string) => {
    setPressedKey(keyId);
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
    }
    pressTimerRef.current = window.setTimeout(() => {
      setPressedKey(null);
    }, 120);
  }, []);

  const handleClear = useCallback(() => {
    setTokens([]);
    setLastExpression(null);
    setJustEvaluated(false);
    setErrorMessage(null);
  }, []);

  const handleDigit = useCallback(
    (digit: string) => {
      setErrorMessage(null);

      if (justEvaluated) {
        setTokens([digit]);
        setLastExpression(null);
        setJustEvaluated(false);
        return;
      }

      setTokens((prev) => {
        if (prev.length === 0) {
          return [digit];
        }

        const last = prev[prev.length - 1];
        if (isOperator(last)) {
          return [...prev, digit];
        }

        const digitCount = last.replace(/[^0-9]/g, '').length;
        if (digitCount >= MAX_OPERAND_LENGTH) {
          return prev;
        }

        if (last === '0') {
          return [...prev.slice(0, -1), digit];
        }
        if (last === '-0') {
          return [...prev.slice(0, -1), `-${digit}`];
        }

        return [...prev.slice(0, -1), last + digit];
      });
    },
    [justEvaluated],
  );

  const handleDecimal = useCallback(() => {
    setErrorMessage(null);

    if (justEvaluated) {
      setTokens(['0.']);
      setLastExpression(null);
      setJustEvaluated(false);
      return;
    }

    setTokens((prev) => {
      if (prev.length === 0) {
        return ['0.'];
      }
      const last = prev[prev.length - 1];
      if (isOperator(last)) {
        return [...prev, '0.'];
      }
      if (last.includes('.')) {
        return prev;
      }
      return [...prev.slice(0, -1), `${last}.`];
    });
  }, [justEvaluated]);

  const handleOperator = useCallback(
    (op: Operator) => {
      setErrorMessage(null);
      setJustEvaluated(false);
      setLastExpression(null);

      setTokens((prev) => {
        if (prev.length === 0) {
          return ['0', op];
        }
        const last = prev[prev.length - 1];
        if (isOperator(last)) {
          return [...prev.slice(0, -1), op];
        }
        // Strip trailing decimal point before attaching operator
        const cleanedLast = last.endsWith('.') ? last.slice(0, -1) : last;
        return [...prev.slice(0, -1), cleanedLast, op];
      });
    },
    [],
  );

  const handleToggleSign = useCallback(() => {
    setErrorMessage(null);
    setJustEvaluated(false);

    setTokens((prev) => {
      if (prev.length === 0) {
        return ['-0'];
      }
      const last = prev[prev.length - 1];
      if (isOperator(last)) {
        return [...prev, '-0'];
      }
      const next = last.startsWith('-') ? last.slice(1) : `-${last}`;
      return [...prev.slice(0, -1), next];
    });
  }, []);

  const handlePercent = useCallback(() => {
    setErrorMessage(null);
    setJustEvaluated(false);
    setTokens((prev) => applyPercent(prev));
  }, []);

  const handleBackspace = useCallback(() => {
    if (errorMessage) {
      handleClear();
      return;
    }
    if (justEvaluated) {
      setLastExpression(null);
      setJustEvaluated(false);
    }

    setTokens((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      if (isOperator(last) || last.length === 1) {
        return prev.slice(0, -1);
      }
      if (last.length === 2 && last.startsWith('-')) {
        return prev.slice(0, -1);
      }
      return [...prev.slice(0, -1), last.slice(0, -1)];
    });
  }, [errorMessage, handleClear, justEvaluated]);

  const handleEquals = useCallback(() => {
    if (tokens.length === 0 || errorMessage) return;

    // Clean trailing operator if user hits "=" immediately after an operator
    const workingTokens = [...tokens];
    while (workingTokens.length > 0 && isOperator(workingTokens[workingTokens.length - 1])) {
      workingTokens.pop();
    }
    if (workingTokens.length === 0) return;

    const exprText = formatExpression(workingTokens);
    const evaluated = evaluateTokens(workingTokens);

    if (!evaluated.ok) {
      setErrorMessage(evaluated.error);
      setLastExpression(exprText);
      setJustEvaluated(true);
      return;
    }

    setLastExpression(`${exprText} =`);
    setTokens([evaluated.raw]);
    setJustEvaluated(true);
    setErrorMessage(null);

    // Record meaningful operations in history
    if (workingTokens.some((t) => isOperator(t))) {
      const entry: HistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        expression: exprText,
        result: evaluated.formatted,
        rawResult: evaluated.raw,
        timestamp: Date.now(),
      };
      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
    }
  }, [errorMessage, tokens]);

  const handleRecallHistory = useCallback((entry: HistoryEntry) => {
    setTokens([entry.rawResult]);
    setLastExpression(`${entry.expression} =`);
    setJustEvaluated(true);
    setErrorMessage(null);
    setHistoryDrawerOpen(false);
    setMode('standard');
  }, []);

  const handleSaveEmiToHistory = useCallback(
    (expression: string, formattedResult: string, rawResult: string) => {
      const entry: HistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        expression,
        result: formattedResult,
        rawResult,
        timestamp: Date.now(),
      };
      setHistory((prev) => [entry, ...prev].slice(0, MAX_HISTORY_ITEMS));
    },
    [],
  );

  const handleUseValueInCalculator = useCallback((value: number, label: string) => {
    const raw = numberToRawString(value);
    setTokens([raw]);
    setLastExpression(label);
    setJustEvaluated(true);
    setErrorMessage(null);
    setMode('standard');
  }, []);

  const handleDeleteHistory = useCallback((id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  // Derived display values
  const activeOperator: Operator | null = useMemo(() => {
    if (tokens.length === 0) return null;
    const last = tokens[tokens.length - 1];
    return isOperator(last) ? last : null;
  }, [tokens]);

  const mainDisplay = useMemo(() => {
    if (errorMessage) return errorMessage;
    if (tokens.length === 0) return '0';
    return formatExpression(tokens);
  }, [errorMessage, tokens]);

  const livePreview = useMemo(() => {
    if (errorMessage || justEvaluated || !hasPendingOperation(tokens)) {
      return null;
    }
    const evalResult = evaluateTokens(tokens);
    return evalResult.ok ? evalResult.formatted : null;
  }, [errorMessage, justEvaluated, tokens]);

  const copyableValue = useMemo(() => {
    if (errorMessage) return '';
    if (tokens.length === 0) return '0';
    if (justEvaluated && tokens.length === 1) {
      return formatNumericString(tokens[0]).replace(/−/g, '-').replace(/,/g, '');
    }
    return mainDisplay;
  }, [errorMessage, justEvaluated, mainDisplay, tokens]);

  const handleCopyDisplay = useCallback(async () => {
    if (!copyableValue) return;
    try {
      await navigator.clipboard.writeText(copyableValue);
      setCopied(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  }, [copyableValue]);

  // Adaptive display text size so long expressions stay legible and single-line friendly
  const displaySizeClass = useMemo(() => {
    if (errorMessage) return 'text-[22px] sm:text-[24px] tracking-tight';
    const len = mainDisplay.length;
    if (len <= 9) return 'text-[44px] sm:text-[50px] tracking-[-0.03em]';
    if (len <= 13) return 'text-[34px] sm:text-[40px] tracking-[-0.025em]';
    if (len <= 18) return 'text-[26px] sm:text-[30px] tracking-[-0.02em]';
    return 'text-[21px] sm:text-[24px] tracking-[-0.01em]';
  }, [errorMessage, mainDisplay.length]);

  // Global keyboard shortcuts (standard mode only, ignore form inputs)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (mode !== 'standard') return;
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const { key } = event;

      if (key >= '0' && key <= '9') {
        event.preventDefault();
        flashKey(key);
        handleDigit(key);
        return;
      }

      if (key === '.' || key === ',') {
        event.preventDefault();
        flashKey('.');
        handleDecimal();
        return;
      }

      if (key === '+' || key === '-' || key === '*' || key === '/') {
        event.preventDefault();
        flashKey(`op-${key}`);
        handleOperator(key);
        return;
      }

      if (key === '%') {
        event.preventDefault();
        flashKey('percent');
        handlePercent();
        return;
      }

      if (key === 'Enter' || key === '=') {
        event.preventDefault();
        flashKey('equals');
        handleEquals();
        return;
      }

      if (key === 'Backspace') {
        event.preventDefault();
        flashKey('backspace');
        handleBackspace();
        return;
      }

      if (key === 'Escape' || key === 'Delete') {
        event.preventDefault();
        flashKey('clear');
        handleClear();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    flashKey,
    handleBackspace,
    handleClear,
    handleDecimal,
    handleDigit,
    handleEquals,
    handleOperator,
    handlePercent,
    mode,
  ]);

  const containerWidthClass = mode === 'standard' ? 'max-w-[840px]' : 'max-w-[960px]';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Minimal Header */}
      <header className={`w-full ${containerWidthClass} mx-auto px-5 sm:px-8 pt-6 pb-4 flex items-center justify-between gap-4 transition-[max-width] duration-200`}>
        <h1 className="text-[17px] font-semibold tracking-[-0.015em] text-[#171a1f] dark:text-[#eef0f2] whitespace-nowrap shrink-0">
          Calculator
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setHistoryDrawerOpen(true)}
            className={`${mode === 'standard' ? 'inline-flex lg:hidden' : 'inline-flex'} items-center gap-1.5 h-10 px-3 rounded-lg text-[13px] font-medium text-[#495057] hover:text-[#171a1f] hover:bg-[#e7eaee] dark:text-[#aeb6c0] dark:hover:text-[#eef0f2] dark:hover:bg-[#1f2328] transition-colors cursor-pointer whitespace-nowrap shrink-0`}
            aria-label="Open calculation history"
          >
            <History className="w-4 h-4" strokeWidth={1.85} />
            <span>History</span>
          </button>

          <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-[#495057] hover:text-[#171a1f] hover:bg-[#e7eaee] dark:text-[#aeb6c0] dark:hover:text-[#eef0f2] dark:hover:bg-[#1f2328] transition-colors cursor-pointer shrink-0"
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            {isDark ? (
              <Sun className="w-[18px] h-[18px]" strokeWidth={1.85} />
            ) : (
              <Moon className="w-[18px] h-[18px]" strokeWidth={1.85} />
            )}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className={`flex-1 w-full ${containerWidthClass} mx-auto px-5 sm:px-8 pb-10 pt-1 flex flex-col ${mode === 'standard' ? 'justify-center' : 'justify-start'}`}>
        {/* Mode Switcher */}
        <div className="mb-5 sm:mb-6 flex justify-center lg:justify-start">
          <div
            className="inline-flex items-center p-1 rounded-xl bg-[#e7eaee] dark:bg-[#1b1f25]"
            role="tablist"
            aria-label="Calculator mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'standard'}
              onClick={() => setMode('standard')}
              className={`px-4 py-1.5 text-[13px] font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'standard'
                  ? 'bg-white text-[#171a1f] dark:bg-[#111315] dark:text-[#eef0f2] shadow-xs'
                  : 'text-[#5f6672] hover:text-[#171a1f] dark:text-[#9aa2ac] dark:hover:text-[#eef0f2]'
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'emi'}
              onClick={() => setMode('emi')}
              className={`px-4 py-1.5 text-[13px] font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'emi'
                  ? 'bg-white text-[#171a1f] dark:bg-[#111315] dark:text-[#eef0f2] shadow-xs'
                  : 'text-[#5f6672] hover:text-[#171a1f] dark:text-[#9aa2ac] dark:hover:text-[#eef0f2]'
              }`}
            >
              EMI
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'loan'}
              onClick={() => setMode('loan')}
              className={`px-4 py-1.5 text-[13px] font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'loan'
                  ? 'bg-white text-[#171a1f] dark:bg-[#111315] dark:text-[#eef0f2] shadow-xs'
                  : 'text-[#5f6672] hover:text-[#171a1f] dark:text-[#9aa2ac] dark:hover:text-[#eef0f2]'
              }`}
            >
              Loan
            </button>
          </div>
        </div>

        {mode === 'emi' ? (
          <EmiCalculator
            onUseInCalculator={(value) => handleUseValueInCalculator(value, 'EMI')}
            onSaveToHistory={handleSaveEmiToHistory}
          />
        ) : mode === 'loan' ? (
          <LoanCalculator
            onUseInCalculator={(value) => handleUseValueInCalculator(value, 'Loan Payment')}
            onSaveToHistory={handleSaveEmiToHistory}
          />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(360px,420px)_1fr] gap-8 lg:gap-10 items-stretch">
          {/* Calculator Instrument */}
          <section
            aria-label="Calculator"
            className="w-full max-w-[440px] mx-auto lg:mx-0 bg-white dark:bg-[#171a1e] border border-[#e2e5ea] dark:border-[#262a30] rounded-2xl p-4 sm:p-5 flex flex-col gap-4 sm:gap-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:shadow-none"
          >
            {/* Display Well */}
            <div className="bg-[#f2f4f7] dark:bg-[#121417] rounded-xl px-4 py-4 sm:px-5 sm:py-5 flex flex-col justify-between min-h-[144px] sm:min-h-[158px]">
              {/* Top row: expression & copy affordance */}
              <div className="flex items-start justify-between gap-3 min-h-[22px]">
                <div
                  className="flex-1 text-left font-mono text-[13px] text-[#6c7480] dark:text-[#868e98] tabular-nums truncate"
                  aria-live="polite"
                >
                  {lastExpression ?? ''}
                </div>

                <button
                  type="button"
                  onClick={handleCopyDisplay}
                  disabled={!copyableValue}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#6c7480] hover:text-[#171a1f] dark:text-[#868e98] dark:hover:text-[#eef0f2] disabled:opacity-30 transition-colors cursor-pointer whitespace-nowrap shrink-0 -mr-1 -mt-0.5 px-1.5 py-0.5 rounded"
                  aria-label="Copy display value"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803d] dark:text-[#4ade80]" strokeWidth={2.2} />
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

              {/* Main Readout */}
              <button
                type="button"
                onClick={handleCopyDisplay}
                className="w-full text-right mt-2 cursor-pointer focus-visible:rounded-md"
                title="Click to copy"
                aria-live="polite"
                aria-atomic="true"
              >
                <div
                  className={`font-mono font-medium tabular-nums leading-[1.15] break-words transition-all duration-100 ${displaySizeClass} ${
                    errorMessage
                      ? 'text-[#b91c1c] dark:text-[#f87171]'
                      : 'text-[#14171a] dark:text-[#f4f6f8]'
                  }`}
                >
                  {mainDisplay}
                </div>
              </button>

              {/* Live Preview */}
              <div className="min-h-[22px] mt-1.5 text-right font-mono text-[15px] text-[#6b7280] dark:text-[#868e98] tabular-nums">
                {livePreview ? `= ${livePreview}` : ''}
              </div>
            </div>

            {/* Keypad */}
            <CalculatorKeypad
              onDigit={handleDigit}
              onDecimal={handleDecimal}
              onOperator={handleOperator}
              onEquals={handleEquals}
              onClear={handleClear}
              onToggleSign={handleToggleSign}
              onPercent={handlePercent}
              onBackspace={handleBackspace}
              activeOperator={activeOperator}
              pressedKey={pressedKey}
            />
          </section>

          {/* Desktop History Tape (open, unboxed beside the instrument) */}
          <aside
            aria-label="Calculation history"
            className="hidden lg:flex flex-col max-h-[540px] py-1"
          >
            <HistoryTape
              entries={history}
              onRecall={handleRecallHistory}
              onDelete={handleDeleteHistory}
              onClearAll={handleClearHistory}
            />

            <div className="mt-4 pt-3 border-t border-[#e2e5ea] dark:border-[#262a30] text-[12px] text-[#7a828e] dark:text-[#78808b] flex items-center gap-2 flex-wrap">
              <span>Enter to calculate</span>
              <span aria-hidden="true">·</span>
              <span>Esc to clear</span>
              <span aria-hidden="true">·</span>
              <span>Click any result to reuse</span>
            </div>
          </aside>
        </div>
        )}
      </main>

      {/* History Drawer (mobile in standard mode, all sizes in EMI mode) */}
      {historyDrawerOpen && (
        <div
          className={`fixed inset-0 z-50 ${mode === 'standard' ? 'lg:hidden' : ''} flex flex-col justify-end lg:flex-row lg:justify-end`}
          role="dialog"
          aria-modal="true"
          aria-label="Calculation history"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px] cursor-pointer"
            onClick={() => setHistoryDrawerOpen(false)}
            aria-label="Close history backdrop"
          />
          <div className="relative bg-white dark:bg-[#171a1e] rounded-t-2xl lg:rounded-t-none lg:rounded-l-2xl border-t lg:border-t-0 lg:border-l border-[#e2e5ea] dark:border-[#262a30] px-5 pt-3 lg:pt-6 pb-6 h-[68vh] lg:h-full lg:w-[360px] flex flex-col">
            <div className="w-9 h-1 rounded-full bg-[#d4d8de] dark:bg-[#343941] mx-auto mb-3 shrink-0 lg:hidden" />
            <HistoryTape
              entries={history}
              onRecall={handleRecallHistory}
              onDelete={handleDeleteHistory}
              onClearAll={handleClearHistory}
              showCloseButton
              onClose={() => setHistoryDrawerOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
