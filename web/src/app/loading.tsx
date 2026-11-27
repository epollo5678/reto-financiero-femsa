/** Mientras Postgres calcula: una sola señal que late, sin spinners genéricos. */
export default function Loading() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-5">
        <div className="relative h-12 w-12">
          <span className="absolute inset-0 animate-pulse-ring rounded-full border border-signal/60" />
          <span className="absolute inset-0 animate-pulse-ring rounded-full border border-signal/40 [animation-delay:0.7s]" />
          <span className="absolute inset-[40%] rounded-full bg-signal shadow-[0_0_24px_#ff5a36]" />
        </div>
        <div className="eyebrow">Calculando sobre el 100%</div>
      </div>
    </div>
  );
}
