/** Mientras Postgres calcula: un indicador discreto, como el de macOS. */
export default function Loading() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="flex flex-col items-center gap-4">
        <div className="h-7 w-7 animate-spin rounded-full border-[2.5px] border-black/10 border-t-tinta" />
        <div className="text-[14px] text-gris">Calculando sobre el 100% del universo</div>
      </div>
    </div>
  );
}
