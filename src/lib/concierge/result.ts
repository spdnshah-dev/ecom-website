/**
 * What every concierge function returns. The MCP route turns `ok` results into
 * a text block plus structuredContent, and failures into `isError` results.
 * Concierge functions never throw for bad input; they return a failure whose
 * message says which input was wrong and what the valid options are.
 */
export type ToolOutcome<T extends Record<string, unknown> = Record<string, unknown>> =
  | { ok: true; text: string; data: T }
  | { ok: false; error: string; data?: Record<string, unknown> };

export const success = <T extends Record<string, unknown>>(text: string, data: T): ToolOutcome<T> => ({
  ok: true,
  text,
  data,
});

export const failure = (error: string, data?: Record<string, unknown>): ToolOutcome<never> => ({
  ok: false,
  error,
  data,
});
