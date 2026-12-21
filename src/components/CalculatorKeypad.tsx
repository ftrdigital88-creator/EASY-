import { Delete } from 'lucide-react';
import type { Operator } from '../lib/calculator';

export interface CalculatorKeypadProps {
  onDigit: (digit: string) => void;
  onDecimal: () => void;
  onOperator: (op: Operator) => void;
  onEquals: () => void;
  onClear: () => void;
  onToggleSign: () => void;
  onPercent: () => void;
  onBackspace: () => void;
  activeOperator: Operator | null;
  pressedKey: string | null;
}

type KeyVariant = 'digit' | 'function' | 'operator' | 'equals';

interface KeyConfig {
  id: string;
  label: string;
  ariaLabel: string;
  variant: KeyVariant;
  action: () => void;
  isActive?: boolean;
  isBackspace?: boolean;
}

export function CalculatorKeypad({
  onDigit,
  onDecimal,
  onOperator,
  onEquals,
  onClear,
  onToggleSign,
  onPercent,
  onBackspace,
  activeOperator,
  pressedKey,
}: CalculatorKeypadProps) {
  const keys: KeyConfig[] = [
    {
      id: 'clear',
      label: 'AC',
      ariaLabel: 'Clear all',
      variant: 'function',
      action: onClear,
    },
    {
      id: 'sign',
      label: '±',
      ariaLabel: 'Toggle positive or negative sign',
      variant: 'function',
      action: onToggleSign,
    },
    {
      id: 'percent',
      label: '%',
      ariaLabel: 'Percent',
      variant: 'function',
      action: onPercent,
    },
    {
      id: 'op-/',
      label: '÷',
      ariaLabel: 'Divide',
      variant: 'operator',
      action: () => onOperator('/'),
      isActive: activeOperator === '/',
    },
    {
      id: '7',
      label: '7',
      ariaLabel: '7',
      variant: 'digit',
      action: () => onDigit('7'),
    },
    {
      id: '8',
      label: '8',
      ariaLabel: '8',
      variant: 'digit',
      action: () => onDigit('8'),
    },
    {
      id: '9',
      label: '9',
      ariaLabel: '9',
      variant: 'digit',
      action: () => onDigit('9'),
    },
    {
      id: 'op-*',
      label: '×',
      ariaLabel: 'Multiply',
      variant: 'operator',
      action: () => onOperator('*'),
      isActive: activeOperator === '*',
    },
    {
      id: '4',
      label: '4',
      ariaLabel: '4',
      variant: 'digit',
      action: () => onDigit('4'),
    },
    {
      id: '5',
      label: '5',
      ariaLabel: '5',
      variant: 'digit',
      action: () => onDigit('5'),
    },
    {
      id: '6',
      label: '6',
      ariaLabel: '6',
      variant: 'digit',
      action: () => onDigit('6'),
    },
    {
      id: 'op--',
      label: '−',
      ariaLabel: 'Subtract',
      variant: 'operator',
      action: () => onOperator('-'),
      isActive: activeOperator === '-',
    },
    {
      id: '1',
      label: '1',
      ariaLabel: '1',
      variant: 'digit',
      action: () => onDigit('1'),
    },
    {
      id: '2',
      label: '2',
      ariaLabel: '2',
      variant: 'digit',
      action: () => onDigit('2'),
    },
    {
      id: '3',
      label: '3',
      ariaLabel: '3',
      variant: 'digit',
      action: () => onDigit('3'),
    },
    {
      id: 'op-+',
      label: '+',
      ariaLabel: 'Add',
      variant: 'operator',
      action: () => onOperator('+'),
      isActive: activeOperator === '+',
    },
    {
      id: '0',
      label: '0',
      ariaLabel: '0',
      variant: 'digit',
      action: () => onDigit('0'),
    },
    {
      id: '.',
      label: '.',
      ariaLabel: 'Decimal point',
      variant: 'digit',
      action: onDecimal,
    },
    {
      id: 'backspace',
      label: 'Backspace',
      ariaLabel: 'Backspace',
      variant: 'digit',
      action: onBackspace,
      isBackspace: true,
    },
    {
      id: 'equals',
      label: '=',
      ariaLabel: 'Equals',
      variant: 'equals',
      action: onEquals,
    },
  ];

  const getKeyClasses = (key: KeyConfig) => {
    const isPressed = pressedKey === key.id;
    const base =
      'relative flex items-center justify-center h-[60px] sm:h-[64px] rounded-xl select-none cursor-pointer transition-all duration-150 ease-out active:scale-[0.96] whitespace-nowrap shrink-0';
    const pressedState = isPressed ? 'scale-[0.96] brightness-95' : '';

    if (key.variant === 'equals') {
      return `${base} ${pressedState} bg-[#d9480f] hover:bg-[#c2410c] text-white font-mono text-[22px] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]`;
    }

    if (key.variant === 'operator') {
      const activeClasses = key.isActive
        ? 'bg-[#171a1f] text-white dark:bg-[#eef0f2] dark:text-[#111315]'
        : 'bg-[#e7eaee] hover:bg-[#dcdfe5] text-[#171a1f] dark:bg-[#24282e] dark:hover:bg-[#2c3138] dark:text-[#f1f3f5]';
      return `${base} ${pressedState} ${activeClasses} font-mono text-[22px] font-medium`;
    }

    if (key.variant === 'function') {
      return `${base} ${pressedState} bg-[#eceef1] hover:bg-[#e1e4e8] text-[#495057] dark:bg-[#1f2328] dark:hover:bg-[#272c32] dark:text-[#b7bec7] text-[17px] font-medium`;
    }

    // digit & backspace
    return `${base} ${pressedState} bg-[#f8f9fa] hover:bg-[#eef0f3] text-[#171a1f] border border-[#e6e9ed] dark:bg-[#1b1e23] dark:hover:bg-[#22262c] dark:text-[#f1f3f5] dark:border-[#262a30] font-mono text-[21px] font-medium tabular-nums`;
  };

  return (
    <div
      className="grid grid-cols-4 gap-2.5 sm:gap-3"
      role="group"
      aria-label="Calculator keypad"
    >
      {keys.map((key) => (
        <button
          key={key.id}
          type="button"
          onClick={key.action}
          aria-label={key.ariaLabel}
          className={getKeyClasses(key)}
        >
          {key.isBackspace ? (
            <Delete className="w-[20px] h-[20px] text-[#495057] dark:text-[#aeb6c0]" strokeWidth={1.85} />
          ) : (
            key.label
          )}
        </button>
      ))}
    </div>
  );
}
