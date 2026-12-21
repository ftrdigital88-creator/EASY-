export type Operator = '+' | '-' | '*' | '/';

export interface HistoryEntry {
  id: string;
  expression: string;
  result: string;
  rawResult: string;
  timestamp: number;
}

const OPERATOR_SYMBOLS: Record<Operator, string> = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷',
};

const PRECEDENCE: Record<Operator, number> = {
  '+': 1,
  '-': 1,
  '*': 2,
  '/': 2,
};

export function isOperator(token: string): token is Operator {
  return token === '+' || token === '-' || token === '*' || token === '/';
}

export function getOperatorSymbol(op: Operator): string {
  return OPERATOR_SYMBOLS[op];
}

/**
 * Normalizes IEEE-754 floating point noise (e.g., 0.1 + 0.2 -> 0.3).
 */
export function normalizeNumber(value: number): number {
  if (!Number.isFinite(value)) return value;
  if (Math.abs(value) < 1e-12) return 0;
  return Number(value.toPrecision(12));
}

/**
 * Converts a raw numeric string (e.g., "12345.67") into a clean display string
 * with grouping commas while preserving trailing decimal points and trailing zeros.
 */
export function formatNumericString(raw: string): string {
  if (!raw || raw === '-') return raw;
  if (raw.includes('e') || raw.includes('E')) {
    return raw;
  }

  const isNegative = raw.startsWith('-');
  const unsigned = isNegative ? raw.slice(1) : raw;
  const [intPart, decPart] = unsigned.split('.');

  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const prefix = isNegative ? '−' : '';

  if (decPart !== undefined) {
    return `${prefix}${formattedInt}.${decPart}`;
  }
  return `${prefix}${formattedInt}`;
}

/**
 * Converts a computed number into a compact raw string suitable for storage and chaining.
 */
export function numberToRawString(value: number): string {
  const clean = normalizeNumber(value);
  if (clean === 0) return '0';

  const abs = Math.abs(clean);
  if (abs >= 1e12 || abs < 1e-7) {
    return clean.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return String(clean);
}

/**
 * Formats an array of expression tokens for human-readable display.
 */
export function formatExpression(tokens: string[]): string {
  return tokens
    .map((token, index) => {
      if (isOperator(token)) {
        return OPERATOR_SYMBOLS[token];
      }
      const formatted = formatNumericString(token);
      // Wrap negative numbers after an operator in parentheses for readability
      if (index > 0 && token.startsWith('-') && token.length > 1) {
        return `(${formatted})`;
      }
      return formatted;
    })
    .join(' ');
}

export type EvalResult =
  | { ok: true; value: number; raw: string; formatted: string }
  | { ok: false; error: string };

/**
 * Evaluates a tokenized arithmetic expression using the Shunting-Yard algorithm
 * with standard operator precedence (* and / before + and -). No eval() used.
 */
export function evaluateTokens(tokens: string[]): EvalResult {
  if (tokens.length === 0) {
    return { ok: true, value: 0, raw: '0', formatted: '0' };
  }

  // Strip a trailing dangling operator for preview/evaluation convenience
  const cleaned = [...tokens];
  while (cleaned.length > 0 && isOperator(cleaned[cleaned.length - 1])) {
    cleaned.pop();
  }

  if (cleaned.length === 0) {
    return { ok: true, value: 0, raw: '0', formatted: '0' };
  }

  // Convert infix to RPN (Reverse Polish Notation)
  const output: (number | Operator)[] = [];
  const ops: Operator[] = [];

  for (const token of cleaned) {
    if (isOperator(token)) {
      while (
        ops.length > 0 &&
        PRECEDENCE[ops[ops.length - 1]] >= PRECEDENCE[token]
      ) {
        output.push(ops.pop()!);
      }
      ops.push(token);
    } else {
      const parsed = Number(token);
      if (!Number.isFinite(parsed)) {
        return { ok: false, error: 'Invalid input' };
      }
      output.push(parsed);
    }
  }

  while (ops.length > 0) {
    output.push(ops.pop()!);
  }

  // Evaluate RPN stack
  const stack: number[] = [];
  for (const item of output) {
    if (typeof item === 'number') {
      stack.push(item);
    } else {
      const b = stack.pop();
      const a = stack.pop();
      if (a === undefined || b === undefined) {
        return { ok: false, error: 'Invalid expression' };
      }

      let res: number;
      switch (item) {
        case '+':
          res = a + b;
          break;
        case '-':
          res = a - b;
          break;
        case '*':
          res = a * b;
          break;
        case '/':
          if (b === 0) {
            return { ok: false, error: 'Cannot divide by zero' };
          }
          res = a / b;
          break;
      }

      if (!Number.isFinite(res)) {
        return { ok: false, error: 'Result out of range' };
      }
      stack.push(res);
    }
  }

  const finalValue = stack[0] ?? 0;
  const raw = numberToRawString(finalValue);
  return {
    ok: true,
    value: normalizeNumber(finalValue),
    raw,
    formatted: formatNumericString(raw),
  };
}

/**
 * Returns true if the expression contains at least one operator and at least
 * two operands, meaning a live preview value adds useful information.
 */
export function hasPendingOperation(tokens: string[]): boolean {
  if (tokens.length < 3) return false;
  const last = tokens[tokens.length - 1];
  return !isOperator(last) && tokens.some((t) => isOperator(t));
}

/**
 * Smart percentage calculation:
 * - For "A + B%" or "A - B%", converts B to (A * B / 100).
 * - Otherwise divides the current operand by 100.
 */
export function applyPercent(tokens: string[]): string[] {
  if (tokens.length === 0) return tokens;

  const last = tokens[tokens.length - 1];
  if (isOperator(last)) {
    return tokens;
  }

  const currentVal = Number(last);
  if (!Number.isFinite(currentVal)) return tokens;

  if (tokens.length >= 3) {
    const prevOp = tokens[tokens.length - 2];
    if (prevOp === '+' || prevOp === '-') {
      const leftEval = evaluateTokens(tokens.slice(0, -2));
      if (leftEval.ok) {
        const computed = leftEval.value * (currentVal / 100);
        return [...tokens.slice(0, -1), numberToRawString(computed)];
      }
    }
  }

  const divided = currentVal / 100;
  return [...tokens.slice(0, -1), numberToRawString(divided)];
}
