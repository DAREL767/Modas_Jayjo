export const MAX_COUNTED_CASH = 2_000_000_000;

/** Parse arithmetic only: never execute an expression as JavaScript. */
export function calculateExpression(expression: string): number {
  if (expression.length > 200) throw new Error("La cuenta es demasiado larga.");
  const text = expression.replace(/\s/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/,/g, ".");
  const tokens = text.match(/(?:\d+(?:\.\d*)?|\.\d+)|[()+*/-]/g) ?? [];
  if (!tokens.length || tokens.join("") !== text) throw new Error("Escribe una cuenta con números y operaciones.");
  let position = 0;
  const checked = (value: number) => {
    if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) throw new Error("El resultado es demasiado grande.");
    return value;
  };
  function primary(): number {
    const token = tokens[position++];
    if (token === "+" || token === "-") return checked((token === "-" ? -1 : 1) * primary());
    if (token === "(") {
      const value = sum();
      if (tokens[position++] !== ")") throw new Error("Revisa los paréntesis de la cuenta.");
      return value;
    }
    if (token === undefined || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) throw new Error("Completa la cuenta antes de calcular.");
    return checked(Number(token));
  }
  function product(): number {
    let value = primary();
    while (tokens[position] === "*" || tokens[position] === "/") {
      const operator = tokens[position++];
      const right = primary();
      if (operator === "/" && right === 0) throw new Error("No se puede dividir entre cero.");
      value = checked(operator === "*" ? value * right : value / right);
    }
    return value;
  }
  function sum(): number {
    let value = product();
    while (tokens[position] === "+" || tokens[position] === "-") {
      const operator = tokens[position++];
      const right = product();
      value = checked(operator === "+" ? value + right : value - right);
    }
    return value;
  }
  const result = sum();
  if (position !== tokens.length) throw new Error("Revisa los números y las operaciones.");
  return Number(result.toFixed(8));
}

export function canUseCashResult(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value) && value >= 0 && value <= MAX_COUNTED_CASH;
}
