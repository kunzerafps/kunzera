import { useCallback, useRef } from "react"
import { submitOrder } from "../lib/appsScript"
import { uploadComprobante } from "../lib/comprobante"
import type { FlowEvent, OrderDraft } from "../types/order"
import { randomId } from "../lib/crypto"
import { clearSubmitted, markSubmitted, submitWaitMs } from "../lib/storage"
import { enviarArmadoConReintento, prepararArmado } from "../lib/armado"
import { turnoVencido } from "../lib/slots"

type Return = {
  submit: (draft: OrderDraft) => Promise<void>
}

export function useOrderSubmit(dispatch: (ev: FlowEvent) => void): Return {
  const idempotencyRef = useRef<string>("")
  // Sobrevive a que el chat se cierre/reabra (FlowRenderer se desmonta y
  // vuelve a montar, pero este hook vive en ChatBot.tsx, que no). Sin esto,
  // reabrir el chat mientras un envío sigue en curso dispara un segundo
  // submit real aunque el primer envío termine bien poco después.
  const inFlightRef = useRef(false)

  const submit = useCallback(
    async (draft: OrderDraft) => {
      if (inFlightRef.current) return
      // Volvió más tarde y la hora de su turno ya pasó: elige otro, igual que
      // si se lo hubieran ocupado, en vez de quedar cargado en el pasado.
      if (draft.pack !== "armado" && turnoVencido(draft.turno)) {
        dispatch({ type: "SUBMIT_ERR", error: "slot_taken" })
        return
      }
      if (!idempotencyRef.current) {
        idempotencyRef.current = draft.idempotencyKey || randomId()
      }
      const key = idempotencyRef.current

      inFlightRef.current = true
      dispatch({ type: "SUBMIT_START" })
      const espera = submitWaitMs()
      if (espera > 0) await new Promise((r) => setTimeout(r, espera))
      markSubmitted()

      // Armado de PC: la fecha límite de entrega se cuenta desde AHORA, y si
      // otro armado cayó en el mismo minuto se reintenta con el siguiente.
      const listo = prepararArmado(draft)
      const result =
        listo.pack === "armado" && listo.turno
          ? await enviarArmadoConReintento(listo.turno, (turno) =>
              submitOrder({ ...listo, turno }, key),
            )
          : await submitOrder(listo, key)
      inFlightRef.current = false
      if (result.ok) {
        if (draft.file) {
          // Fire-and-forget: no bloquea la confirmación al cliente.
          uploadComprobante(key, draft.file)
        }
        dispatch({ type: "SUBMIT_OK", fileUrl: result.fileUrl || "" })
        idempotencyRef.current = ""
      } else {
        clearSubmitted()
        dispatch({ type: "SUBMIT_ERR", error: result.error })
      }
    },
    [dispatch],
  )

  return { submit }
}
