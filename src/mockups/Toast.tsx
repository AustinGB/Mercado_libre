import { useEffect, useRef, useState } from 'react';

export interface ToastState {
  message: string | null;
  show: (m: string) => void;
}

/** Mensaje breve para opciones no disponibles en la maqueta. */
export function useToast(): ToastState {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    message,
    show: (m) => {
      setMessage(m);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMessage(null), 2500);
    },
  };
}

export function Toast({ state }: { state: ToastState }) {
  if (!state.message) return null;
  return (
    <div role="status" className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-md bg-[#333] px-4 py-2 text-[14px] text-white shadow-lg">
      {state.message}
    </div>
  );
}
