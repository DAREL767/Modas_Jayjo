import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api } from "../api/endpoints";
import { CashRegisterPage } from "./CashRegisterPage";
import type { CashSession } from "../api/types";

vi.mock("../auth/AuthProvider", () => ({ useAuth: () => ({ accessToken: "token", user: { id: "admin", role: "admin" } }) }));
const session: CashSession = { id: "cash-id", status: "open", opening_cash_cop: 100000, sales_cash_cop: 75000,
  exchange_cash_cop: -7000, opened_by: "admin", opened_at: "2026-12-09T12:00:00Z" };

beforeEach(() => vi.spyOn(api, "currentCashSession").mockResolvedValue(session));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("shows the expected money and breakdown before closing, including refunds", async () => {
  render(<CashRegisterPage />);
  const expected = await screen.findByRole("region", { name: "Efectivo esperado antes del cierre" });
  expect(within(expected).getByText("$ 168.000")).toBeInTheDocument();
  expect(expected).toHaveTextContent("Base $ 100.000 + ventas $ 75.000");
  expect(expected).toHaveTextContent("Ajustes por cambios");
  expect(expected).toHaveTextContent("7.000");
  expect(screen.getByLabelText("Efectivo contado físicamente (COP)")).toHaveValue(0);
});

it("uses a calculator result only on demand and keeps closing as a separate explicit action", async () => {
  const close = vi.spyOn(api, "closeCashSession").mockResolvedValue({ ...session, status: "closed", expected_cash_cop: 168000, counted_cash_cop: 190000, difference_cash_cop: 22000 });
  render(<CashRegisterPage />);
  await screen.findByRole("region", { name: "Efectivo esperado antes del cierre" });
  fireEvent.click(screen.getByText("Calculadora de efectivo"));
  fireEvent.change(screen.getByLabelText("Cuenta a calcular"), { target: { value: "3 × 50000 + 2 × 20000" } });
  fireEvent.keyDown(screen.getByLabelText("Cuenta a calcular"), { key: "Enter" });
  expect(screen.getByRole("status")).toHaveTextContent("190.000");
  expect(screen.getByLabelText("Efectivo contado físicamente (COP)")).toHaveValue(0);
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Usar como efectivo contado" }));
  expect(screen.getByLabelText("Efectivo contado físicamente (COP)")).toHaveValue(190000);
  expect(close).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar y cerrar caja" }));
  await waitFor(() => expect(close).toHaveBeenCalledWith("token", 190000, undefined));
  expect(await screen.findByText("El conteo y el cierre de caja quedaron registrados.")).toBeInTheDocument();
});

it("does not apply negative or fractional calculator results and discards stale results on edit", async () => {
  render(<CashRegisterPage />);
  await screen.findByRole("region", { name: "Efectivo esperado antes del cierre" });
  fireEvent.click(screen.getByText("Calculadora de efectivo"));
  const input = screen.getByLabelText("Cuenta a calcular");
  for (const expression of ["1 - 2", "1 / 2"]) {
    fireEvent.change(input, { target: { value: expression } });
    fireEvent.click(screen.getByRole("button", { name: "Calcular resultado" }));
    expect(screen.getByRole("button", { name: "Usar como efectivo contado" })).toBeDisabled();
  }
  fireEvent.change(input, { target: { value: "2 +" } });
  expect(screen.queryByRole("button", { name: "Usar como efectivo contado" })).not.toBeInTheDocument();
});
