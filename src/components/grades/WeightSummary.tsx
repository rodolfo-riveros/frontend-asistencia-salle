"use client"

/**
 * Resumen informativo de pesos del registro auxiliar.
 * Replica la lógica de cálculo del promedio (calculateFinal):
 *  - Cada indicador aporta según su peso, normalizado entre los indicadores que tienen instrumentos.
 *  - Dentro de un indicador, cada instrumento aporta según su peso, normalizado entre sus instrumentos.
 */

import * as React from "react"
import { AlertTriangle, CheckCircle2, ChevronDown, Scale } from "lucide-react"
import { cn } from "@/lib/utils"

export interface WeightColumn {
  id: string
  name: string
  indicatorCode: string
  indicatorDescription?: string
  indicatorWeight: number
  instrumentWeight: number
}

export interface IndicatorWeightRow {
  code: string
  description: string
  weight: number
  instrumentsTotal: number
  instruments: { id: string; name: string; weight: number; effective: number }[]
}

const round1 = (n: number) => Math.round(n * 10) / 10
const pct = (n: number) => `${round1(n)}%`

export function computeWeights(columns: WeightColumn[], indicators: any[] = []) {
  const map = new Map<string, IndicatorWeightRow>()

  // Indicadores registrados (aunque aún no tengan instrumentos)
  indicators.forEach((ind: any) => {
    const code = ind.codigo ?? ind.code
    if (!code) return
    map.set(code, {
      code,
      description: ind.descripcion ?? ind.description ?? "",
      weight: Number(ind.peso_porcentaje ?? ind.peso ?? 0),
      instrumentsTotal: 0,
      instruments: [],
    })
  })

  columns.forEach((c) => {
    if (!map.has(c.indicatorCode)) {
      map.set(c.indicatorCode, {
        code: c.indicatorCode,
        description: c.indicatorDescription ?? "",
        weight: c.indicatorWeight,
        instrumentsTotal: 0,
        instruments: [],
      })
    }
    const row = map.get(c.indicatorCode)!
    row.instruments.push({ id: c.id, name: c.name, weight: c.instrumentWeight, effective: 0 })
    row.instrumentsTotal += c.instrumentWeight
  })

  const rows = [...map.values()].sort((a, b) =>
    a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: "base" }),
  )

  const indicatorsTotal = rows.reduce((s, r) => s + r.weight, 0)
  const activeTotal = rows.filter((r) => r.instruments.length > 0).reduce((s, r) => s + r.weight, 0)

  const effectiveById: Record<string, number> = {}
  rows.forEach((r) => {
    r.instruments.forEach((inst) => {
      const indShare = activeTotal > 0 ? r.weight / activeTotal : 0
      const instShare = r.instrumentsTotal > 0 ? inst.weight / r.instrumentsTotal : 0
      inst.effective = indShare * instShare * 100
      effectiveById[inst.id] = inst.effective
    })
  })

  return { rows, indicatorsTotal, effectiveById }
}

export function WeightSummary({ columns, indicators }: { columns: WeightColumn[]; indicators: any[] }) {
  const [open, setOpen] = React.useState(true)
  const { rows, indicatorsTotal } = React.useMemo(() => computeWeights(columns, indicators), [columns, indicators])

  if (rows.length === 0) return null

  const indicatorsOk = Math.abs(indicatorsTotal - 100) < 0.01
  const warnings = rows.filter((r) => r.instruments.length > 0 && Math.abs(r.instrumentsTotal - 100) >= 0.01).length
    + rows.filter((r) => r.instruments.length === 0).length
    + (indicatorsOk ? 0 : 1)

  return (
    <div className="bg-card rounded-2xl md:rounded-[2rem] shadow-xl border border-border overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 px-5 md:px-8 py-4 hover:bg-muted/50 transition-colors"
      >
        <span className="flex items-center gap-3">
          <span className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Scale className="h-4 w-4" /></span>
          <span className="text-left">
            <span className="block text-xs font-black uppercase tracking-widest text-foreground">Resumen de pesos</span>
            <span className="block text-[10px] text-muted-foreground font-bold">
              {warnings === 0 ? "Todos los pesos están bien configurados" : `${warnings} aviso${warnings > 1 ? "s" : ""} por revisar`}
            </span>
          </span>
        </span>
        <span className="flex items-center gap-3">
          <span className={cn("text-[10px] font-black uppercase px-2.5 py-1 rounded-lg", indicatorsOk ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
            Indicadores: {pct(indicatorsTotal)}
          </span>
          <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
        </span>
      </button>

      {open && (
        <div className="px-5 md:px-8 pb-6 space-y-4">
          {!indicatorsOk && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              Los pesos de los indicadores suman {pct(indicatorsTotal)} (lo esperado es 100%). El promedio se calcula de forma proporcional.
            </p>
          )}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((r) => {
              const empty = r.instruments.length === 0
              const instOk = !empty && Math.abs(r.instrumentsTotal - 100) < 0.01
              return (
                <div key={r.code} className="rounded-2xl border border-border p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-primary">{r.code}</p>
                      {r.description && <p className="text-[10px] text-muted-foreground leading-snug line-clamp-2">{r.description}</p>}
                    </div>
                    <span className="text-sm font-black text-foreground shrink-0">{pct(r.weight)}</span>
                  </div>

                  {empty ? (
                    <p className="text-[10px] font-bold text-amber-700 flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5" /> Sin instrumentos: no cuenta en el promedio</p>
                  ) : (
                    <>
                      <ul className="space-y-1.5">
                        {r.instruments.map((inst) => (
                          <li key={inst.id} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="truncate font-bold text-foreground/90" title={inst.name}>{inst.name}</span>
                            <span className="shrink-0 text-muted-foreground font-bold">
                              {pct(inst.weight)} <span className="text-primary">→ {pct(inst.effective)} del promedio</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                      <p className={cn("text-[10px] font-bold flex items-center gap-1.5", instOk ? "text-emerald-700" : "text-amber-700")}>
                        {instOk ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}
                        Instrumentos suman {pct(r.instrumentsTotal)}
                        {!instOk && " (se reparte en proporción)"}
                      </p>
                    </>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
