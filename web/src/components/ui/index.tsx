/**
 * Componentes base estilo shadcn/ui (Radix + cva + Tailwind), escritos a mano en el proyecto
 * como recomienda shadcn: el código es nuestro y se puede ajustar.
 */
"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as LabelPrimitive from "@radix-ui/react-label";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/* ---------- Button ---------- */
export const buttonVariants = cva(
  "group/btn relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[13px] font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal/50 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[15px] [&_svg]:shrink-0 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: "bg-bone text-ink shadow-[0_0_0_1px_rgba(255,255,255,0.1),0_8px_24px_-8px_rgba(236,233,226,0.35)] hover:bg-white",
        signal: "bg-signal text-white shadow-[0_8px_30px_-6px_rgba(255,90,54,0.6)] hover:bg-[#ff6d4d]",
        destructive: "bg-signal text-white hover:bg-[#ff6d4d]",
        outline: "border border-white/10 bg-white/[0.02] text-foreground hover:border-white/20 hover:bg-white/[0.06]",
        secondary: "bg-white/[0.06] text-foreground hover:bg-white/10",
        ghost: "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
        link: "text-foreground underline-offset-4 hover:underline",
      },
      size: { default: "h-9 px-4", sm: "h-8 px-3 text-[12px]", lg: "h-11 px-6 text-[14px]", icon: "h-8 w-8" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
});
Button.displayName = "Button";

/* ---------- Card ---------- */
export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("panel relative rounded-2xl border border-white/[0.07] text-card-foreground", className)} {...p} />;
}
export function CardHeader({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-1.5 p-6 pb-4", className)} {...p} />;
}
export function CardTitle({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn("eyebrow text-[10.5px] text-muted-foreground", className)} {...p} />;
}
export function CardDescription({ className, ...p }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-[13px] leading-relaxed text-muted-foreground", className)} {...p} />;
}
export function CardContent({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-6 pt-0", className)} {...p} />;
}

/* ---------- Badge ---------- */
export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-[3px] font-mono text-[10px] font-medium uppercase leading-none tracking-[0.08em]",
  {
    variants: {
      variant: {
        default: "border-white/10 bg-white/[0.04] text-foreground",
        secondary: "border-transparent bg-white/[0.05] text-muted-foreground",
        outline: "border-white/12 text-foreground",
        critico: "border-signal/30 bg-signal/10 text-signal-soft",
        alerta: "border-ember/30 bg-ember/10 text-ember",
        bueno: "border-mint/30 bg-mint/10 text-mint",
        serio: "border-[#f2895a]/30 bg-[#f2895a]/10 text-[#f2895a]",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Badge({ className, variant, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...p} />;
}

/* ---------- Inputs ---------- */
const campo =
  "rounded-xl border border-white/[0.08] bg-white/[0.025] text-[13px] text-foreground transition-colors placeholder:text-muted-foreground/70 hover:border-white/15 focus-visible:border-signal/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-signal/10 disabled:opacity-50";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn("flex h-9 w-full px-3 py-1", campo, className)} {...p} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn("flex min-h-[80px] w-full px-3 py-2.5 leading-relaxed", campo, className)} {...p} />
));
Textarea.displayName = "Textarea";

export const NativeSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select
    ref={ref}
    className={cn(
      "h-9 cursor-pointer appearance-none bg-[length:10px] bg-[right_0.8rem_center] bg-no-repeat pl-3 pr-8",
      "bg-[url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'><path d='M1 1l4 4 4-4' stroke='%238b8a85' stroke-width='1.4' fill='none' stroke-linecap='round'/></svg>\")]",
      campo,
      className,
    )}
    {...p}
  />
));
NativeSelect.displayName = "NativeSelect";

export function Label({ className, ...p }: React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>) {
  return <LabelPrimitive.Root className={cn("eyebrow block text-[10px]", className)} {...p} />;
}

/* ---------- Table ---------- */
export function Table({ className, ...p }: React.HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="relative w-full overflow-auto">
      <table className={cn("w-full caption-bottom text-[13px]", className)} {...p} />
    </div>
  );
}
export const THead = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <thead {...p} className={cn("[&_tr]:border-b [&_tr]:border-white/[0.06] [&_tr:hover]:bg-transparent", p.className)} />;
export const TBody = (p: React.HTMLAttributes<HTMLTableSectionElement>) => <tbody {...p} className={cn("[&_tr:last-child]:border-0", p.className)} />;
export const TR = (p: React.HTMLAttributes<HTMLTableRowElement>) => <tr {...p} className={cn("border-b border-white/[0.045] transition-colors hover:bg-white/[0.025]", p.className)} />;
export const TH = (p: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th {...p} className={cn("h-10 px-4 text-left align-middle font-mono text-[10px] font-normal uppercase tracking-[0.14em] text-muted-foreground", p.className)} />
);
export const TD = (p: React.TdHTMLAttributes<HTMLTableCellElement>) => <td {...p} className={cn("px-4 py-3 align-middle", p.className)} />;

/* ---------- Tabs ---------- */
export const Tabs = TabsPrimitive.Root;
export function TabsList({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn("inline-flex h-9 items-center rounded-full border border-white/[0.07] bg-white/[0.02] p-1 text-muted-foreground", className)} {...p} />;
}
export function TabsTrigger({ className, ...p }: React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn("inline-flex items-center justify-center whitespace-nowrap rounded-full px-3.5 py-1 text-[12.5px] transition-all data-[state=active]:bg-bone data-[state=active]:text-ink", className)}
      {...p}
    />
  );
}
export const TabsContent = TabsPrimitive.Content;

/* ---------- Tooltip ---------- */
export const TooltipProvider = TooltipPrimitive.Provider;
export function Tip({ children, content, side }: { children: React.ReactNode; content: React.ReactNode; side?: "top" | "right" | "bottom" | "left" }) {
  return (
    <TooltipPrimitive.Root delayDuration={120}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={8}
          className="glass z-[60] max-w-xs rounded-lg border border-white/10 px-3 py-2 text-[12px] leading-snug text-foreground shadow-2xl animate-in fade-in-0 zoom-in-95"
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/* ---------- Dialog ---------- */
export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export function DialogContent({ className, children, title, description }: { className?: string; children: React.ReactNode; title: string; description?: string }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      <DialogPrimitive.Content
        className={cn(
          "glass fixed left-1/2 top-1/2 z-50 grid w-full max-w-lg -translate-x-1/2 -translate-y-1/2 gap-5 rounded-2xl border border-white/10 p-7 shadow-2xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
          className,
        )}
      >
        <div>
          <DialogPrimitive.Title className="display text-[26px] leading-tight">{title}</DialogPrimitive.Title>
          {description && <DialogPrimitive.Description className="mt-1.5 text-[13px] text-muted-foreground">{description}</DialogPrimitive.Description>}
        </div>
        {children}
        <DialogPrimitive.Close className="absolute right-5 top-5 rounded-full p-1 text-muted-foreground transition hover:bg-white/10 hover:text-foreground">
          <X className="h-4 w-4" />
          <span className="sr-only">Cerrar</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/* ---------- Varios ---------- */
export function Separator({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-white/[0.06]", className)} />;
}
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-shimmer rounded-xl bg-[linear-gradient(90deg,rgba(255,255,255,0.02),rgba(255,255,255,0.06),rgba(255,255,255,0.02))] bg-[length:200%_100%]", className)} />;
}
