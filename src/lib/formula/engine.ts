/**
 * Formula Engine
 *
 * Design decisions:
 * - Hand-rolled recursive-descent parser — avoids a heavy dependency for a
 *   targeted feature set and keeps the bundle small.
 * - Supports: arithmetic (+−×÷), cell references (A1), ranges (A1:B3),
 *   and functions: SUM, AVERAGE, MIN, MAX, COUNT, IF, CONCAT.
 * - Circular reference detection via a visited-set during evaluation.
 * - Returns string errors prefixed with '#' on failure so the grid can
 *   render them without crashing.
 */

import type { SheetData } from '@/types';

// ─── Address Utilities ────────────────────────────────────────────────────────

export function colLetterToIndex(col: string): number {
  let result = 0;
  for (let i = 0; i < col.length; i++) {
    result = result * 26 + (col.charCodeAt(i) - 64);
  }
  return result - 1; // 0-based
}

export function colIndexToLetter(index: number): string {
  let result = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

export function parseAddress(addr: string): { col: number; row: number } | null {
  const match = addr.match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  return { col: colLetterToIndex(match[1]!), row: parseInt(match[2]!, 10) - 1 };
}

export function expandRange(range: string): string[] {
  const [start, end] = range.split(':');
  if (!start || !end) return [];

  const s = parseAddress(start.trim());
  const e = parseAddress(end.trim());
  if (!s || !e) return [];

  const addresses: string[] = [];
  for (let r = Math.min(s.row, e.row); r <= Math.max(s.row, e.row); r++) {
    for (let c = Math.min(s.col, e.col); c <= Math.max(s.col, e.col); c++) {
      addresses.push(`${colIndexToLetter(c)}${r + 1}`);
    }
  }
  return addresses;
}

// ─── Tokenizer ────────────────────────────────────────────────────────────────

type TokenType =
  | 'NUMBER'
  | 'STRING'
  | 'CELL_RANGE'
  | 'CELL_REF'
  | 'FUNC'
  | 'OP'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'EOF';

interface Token {
  type: TokenType;
  value: string;
}

function tokenize(formula: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < formula.length) {
    const ch = formula[i]!;

    if (/\s/.test(ch)) { i++; continue; }

    // Number
    if (/[\d.]/.test(ch)) {
      let num = '';
      while (i < formula.length && /[\d.]/.test(formula[i]!)) num += formula[i++];
      tokens.push({ type: 'NUMBER', value: num });
      continue;
    }

    // String literal
    if (ch === '"') {
      let str = '';
      i++;
      while (i < formula.length && formula[i] !== '"') str += formula[i++];
      i++; // closing quote
      tokens.push({ type: 'STRING', value: str });
      continue;
    }

    // Identifiers: function names or cell references
    if (/[A-Za-z]/.test(ch)) {
      let ident = '';
      while (i < formula.length && /[A-Za-z0-9]/.test(formula[i]!)) ident += formula[i++];
      const upper = ident.toUpperCase();

      // Look-ahead for range
      if (formula[i] === ':') {
        let after = '';
        let j = i + 1;
        while (j < formula.length && /[A-Za-z0-9]/.test(formula[j]!)) after += formula[j++];
        tokens.push({ type: 'CELL_RANGE', value: `${upper}:${after.toUpperCase()}` });
        i = j;
        continue;
      }

      // Cell reference: letter(s) followed by digit(s)
      if (/^[A-Z]+\d+$/.test(upper)) {
        tokens.push({ type: 'CELL_REF', value: upper });
      } else if (/^[A-Z]+$/.test(upper) && formula[i] === '(') {
        tokens.push({ type: 'FUNC', value: upper });
      } else {
        // Treat as #NAME? at eval time
        tokens.push({ type: 'FUNC', value: upper });
      }
      continue;
    }

    if (ch === '(') { tokens.push({ type: 'LPAREN', value: '(' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'RPAREN', value: ')' }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'COMMA', value: ',' }); i++; continue; }
    if ('+-*/^&<>='.includes(ch)) {
      // Handle two-char ops
      const two = formula.slice(i, i + 2);
      if (['<=', '>=', '<>'].includes(two)) { tokens.push({ type: 'OP', value: two }); i += 2; }
      else { tokens.push({ type: 'OP', value: ch }); i++; }
      continue;
    }

    // Unknown — skip
    i++;
  }

  tokens.push({ type: 'EOF', value: '' });
  return tokens;
}

// ─── Parser / Evaluator ───────────────────────────────────────────────────────

type EvalValue = number | string | boolean;

class FormulaParser {
  private tokens: Token[];
  private pos = 0;
  private cells: SheetData;
  private visited: Set<string>;

  constructor(tokens: Token[], cells: SheetData, visited: Set<string>) {
    this.tokens = tokens;
    this.cells = cells;
    this.visited = visited;
  }

  private peek(): Token {
    return this.tokens[this.pos]!;
  }

  private consume(): Token {
    return this.tokens[this.pos++]!;
  }

  parse(): EvalValue {
    const val = this.parseExpression();
    return val;
  }

  private parseExpression(): EvalValue {
    return this.parseAddSub();
  }

  private parseAddSub(): EvalValue {
    let left = this.parseMulDiv();
    while (this.peek().type === 'OP' && ['+', '-', '&'].includes(this.peek().value)) {
      const op = this.consume().value;
      const right = this.parseMulDiv();
      if (op === '&') {
        left = String(left) + String(right);
      } else if (op === '+') {
        left = this.toNum(left) + this.toNum(right);
      } else {
        left = this.toNum(left) - this.toNum(right);
      }
    }
    return left;
  }

  private parseMulDiv(): EvalValue {
    let left = this.parsePower();
    while (this.peek().type === 'OP' && ['*', '/'].includes(this.peek().value)) {
      const op = this.consume().value;
      const right = this.parsePower();
      if (op === '*') {
        left = this.toNum(left) * this.toNum(right);
      } else {
        const denom = this.toNum(right);
        if (denom === 0) throw new Error('#DIV/0!');
        left = this.toNum(left) / denom;
      }
    }
    return left;
  }

  private parsePower(): EvalValue {
    let base = this.parseUnary();
    if (this.peek().type === 'OP' && this.peek().value === '^') {
      this.consume();
      const exp = this.parseUnary();
      return Math.pow(this.toNum(base), this.toNum(exp));
    }
    return base;
  }

  private parseUnary(): EvalValue {
    if (this.peek().type === 'OP' && this.peek().value === '-') {
      this.consume();
      return -this.toNum(this.parseAtom());
    }
    if (this.peek().type === 'OP' && this.peek().value === '+') {
      this.consume();
    }
    return this.parseAtom();
  }

  private parseAtom(): EvalValue {
    const tok = this.peek();

    if (tok.type === 'NUMBER') {
      this.consume();
      return parseFloat(tok.value);
    }

    if (tok.type === 'STRING') {
      this.consume();
      return tok.value;
    }

    if (tok.type === 'CELL_REF') {
      this.consume();
      return this.resolveCell(tok.value);
    }

    if (tok.type === 'FUNC') {
      this.consume();
      return this.evalFunction(tok.value);
    }

    if (tok.type === 'LPAREN') {
      this.consume();
      const val = this.parseExpression();
      if (this.peek().type === 'RPAREN') this.consume();
      return val;
    }

    throw new Error(`#VALUE!`);
  }

  private evalFunction(name: string): EvalValue {
    if (this.peek().type !== 'LPAREN') throw new Error('#NAME?');
    this.consume(); // (

    const args = this.parseArgList();

    if (this.peek().type === 'RPAREN') this.consume();

    switch (name) {
      case 'SUM': return args.reduce((s, v) => s + this.toNum(v), 0);
      case 'AVERAGE': {
        if (args.length === 0) throw new Error('#DIV/0!');
        return args.reduce((s, v) => s + this.toNum(v), 0) / args.length;
      }
      case 'MIN': return Math.min(...args.map(v => this.toNum(v)));
      case 'MAX': return Math.max(...args.map(v => this.toNum(v)));
      case 'COUNT': return args.filter(v => typeof v === 'number' || !isNaN(Number(v))).length;
      case 'IF': {
        const [cond, then_, else_] = args;
        return this.isTruthy(cond) ? (then_ ?? true) : (else_ ?? false);
      }
      case 'CONCAT': return args.map(String).join('');
      case 'ROUND': {
        const [num, digits] = args;
        const d = digits !== undefined ? this.toNum(digits) : 0;
        return parseFloat(this.toNum(num).toFixed(d));
      }
      case 'ABS': return Math.abs(this.toNum(args[0]));
      case 'SQRT': {
        const n = this.toNum(args[0]);
        if (n < 0) throw new Error('#VALUE!');
        return Math.sqrt(n);
      }
      default:
        throw new Error('#NAME?');
    }
  }

  private parseArgList(): EvalValue[] {
    const args: EvalValue[] = [];
    if (this.peek().type === 'RPAREN') return args;

    // First arg might be a range
    args.push(...this.parseArgItem());

    while (this.peek().type === 'COMMA') {
      this.consume();
      if (this.peek().type === 'RPAREN') break;
      args.push(...this.parseArgItem());
    }

    return args;
  }

  private parseArgItem(): EvalValue[] {
    if (this.peek().type === 'CELL_RANGE') {
      const range = this.consume().value;
      return expandRange(range).map(addr => this.resolveCell(addr));
    }
    return [this.parseExpression()];
  }

  private resolveCell(addr: string): EvalValue {
    if (this.visited.has(addr)) throw new Error('#CIRCULAR!');

    const cell = this.cells[addr];
    if (!cell) return 0;

    const raw = cell.value;
    if (!raw.startsWith('=')) {
      const n = Number(raw);
      return isNaN(n) ? raw : n;
    }

    // Recurse into formula
    this.visited.add(addr);
    try {
      const result = evaluateFormula(raw.slice(1), this.cells, new Set(this.visited));
      this.visited.delete(addr);
      const n = Number(result);
      return isNaN(n) ? result : n;
    } catch (e) {
      this.visited.delete(addr);
      throw e;
    }
  }

  private toNum(v: EvalValue | undefined): number {
    if (v === undefined || v === null) return 0;
    if (typeof v === 'boolean') return v ? 1 : 0;
    const n = Number(v);
    if (isNaN(n)) throw new Error('#VALUE!');
    return n;
  }

  private isTruthy(v: EvalValue | undefined): boolean {
    if (v === undefined || v === false || v === 0 || v === '') return false;
    return true;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function evaluateFormula(
  expression: string,
  cells: SheetData,
  visited = new Set<string>()
): string {
  try {
    const tokens = tokenize(expression);
    const parser = new FormulaParser(tokens, cells, visited);
    const result = parser.parse();

    if (typeof result === 'number') {
      // Format cleanly: strip floating-point noise
      const fixed = parseFloat(result.toPrecision(10));
      return String(fixed);
    }
    if (typeof result === 'boolean') return result ? 'TRUE' : 'FALSE';
    return String(result);
  } catch (err) {
    if (err instanceof Error) return err.message;
    return '#ERROR!';
  }
}

export function computeCell(raw: string, cells: SheetData): string {
  if (!raw.startsWith('=')) return raw;
  return evaluateFormula(raw.slice(1), cells);
}

/** Re-compute all formula cells in the sheet. */
export function recomputeAll(cells: SheetData): SheetData {
  const updated = { ...cells };
  for (const [addr, cell] of Object.entries(updated)) {
    if (cell.value.startsWith('=')) {
      updated[addr] = {
        ...cell,
        computed: computeCell(cell.value, updated),
      };
    }
  }
  return updated;
}
