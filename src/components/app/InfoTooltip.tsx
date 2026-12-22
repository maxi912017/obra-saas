import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface InfoTooltipProps {
  text: string;
  label?: string;
}

/**
 * Muestra una explicación breve en `hover` (PC) y al tocar (PWA/móvil).
 */
export function InfoTooltip({ text, label = "Más información" }: InfoTooltipProps) {
  return (
    <>
      <span className="hidden md:inline-flex">
        <TooltipProvider delayDuration={180}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={label}
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-primary"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs text-xs leading-snug">
              {text}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </span>
      <span className="inline-flex md:hidden">
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={label}
              className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition-colors active:text-primary"
            >
              <Info className="h-3.5 w-3.5" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-2.5 text-xs leading-snug">
            {text}
          </PopoverContent>
        </Popover>
      </span>
    </>
  );
}
