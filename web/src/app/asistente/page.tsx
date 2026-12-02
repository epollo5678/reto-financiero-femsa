import { ChatArgus } from "@/components/app/chat-argus";
import { Reveal } from "@/components/app/motion";

export const metadata = { title: "LLM · Argus Audit" };

export default function AsistentePage() {
  return (
    <>
      <Reveal className="mb-10 pt-4 text-center">
        <h1 className="display mx-auto text-[52px] leading-[1.04] md:text-[72px]">
          Pregúntale a <span className="text-azul-gradient">Argus.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-balance text-[21px] leading-[1.4] tracking-[-0.02em] text-gris">
          Respuestas con los datos de auditoría, con la fuente a la vista.
        </p>
      </Reveal>
      <ChatArgus />
    </>
  );
}
