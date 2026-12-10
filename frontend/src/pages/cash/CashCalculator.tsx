import { useState } from "react";
import { Button } from "../../components/Panel";
import { calculateExpression, canUseCashResult } from "./calculator";

const keys = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "0", ".", "(", "+", ")"];

export function CashCalculator({ onUseResult, disabled = false }: { onUseResult: (value: number) => void; disabled?: boolean }) {
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState<number | null>(null);
  const [error, setError] = useState("");
  const edit = (value: string) => { setExpression(value.slice(0, 200)); setResult(null); setError(""); };
  const calculate = () => {
    try { setResult(calculateExpression(expression)); setError(""); }
    catch (caught) { setResult(null); setError(caught instanceof Error ? caught.message : "Revisa la cuenta."); }
  };
  return <details className="rounded-2xl border border-slate-200 bg-white p-4">
    <summary className="cursor-pointer font-semibold text-slate-900">Calculadora de efectivo</summary>
    <div className="mt-4 space-y-3">
      <label className="grid gap-1.5 text-sm font-medium text-slate-700">Cuenta a calcular
        <input className="min-h-11 w-full rounded-xl border border-slate-300 px-3 font-mono" value={expression} maxLength={200} inputMode="text" autoComplete="off" placeholder="3 × 50000 + 2 × 20000" disabled={disabled}
          onChange={(event) => edit(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); calculate(); } }} />
      </label>
      <p className="text-xs text-slate-500">Usa números sin separadores de miles. También puedes escribir con el teclado.</p>
      <div className="grid grid-cols-4 gap-2">{keys.map((key) => <button key={key} type="button" disabled={disabled} className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 hover:bg-blue-50 disabled:opacity-50" onClick={() => edit(expression + key)}>{key}</button>)}
        <button type="button" className="min-h-11 rounded-xl border border-slate-200 text-sm" disabled={disabled} onClick={() => edit(expression.slice(0, -1))} aria-label="Borrar último carácter">⌫</button>
        <button type="button" className="min-h-11 rounded-xl border border-slate-200 text-sm" disabled={disabled} onClick={() => edit("")}>Limpiar</button>
        <button type="button" className="min-h-11 rounded-xl bg-blue-600 font-bold text-white disabled:opacity-50" disabled={disabled || !expression.trim()} onClick={calculate} aria-label="Calcular resultado">=</button>
      </div>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {result !== null && <div className="space-y-3 border-t border-slate-200 pt-3">
        <p role="status" className="break-words text-xl font-bold text-slate-900">Resultado: {new Intl.NumberFormat("es-CO", { maximumFractionDigits: 8 }).format(result)}</p>
        {!canUseCashResult(result) && <p className="text-xs text-amber-800">Para el conteo usa un resultado en pesos enteros entre $0 y $2.000.000.000.</p>}
        <Button type="button" variant="secondary" disabled={disabled || !canUseCashResult(result)} onClick={() => { if (canUseCashResult(result)) onUseResult(result); }}>Usar como efectivo contado</Button>
      </div>}
    </div>
  </details>;
}
