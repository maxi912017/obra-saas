import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const KEY = "arc:privacy";

export function PrivacyToggle() {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(KEY) === "1";
    setHidden(saved);
    document.documentElement.classList.toggle("privacy-mode", saved);
  }, []);

  const toggle = () => {
    const next = !hidden;
    setHidden(next);
    document.documentElement.classList.toggle("privacy-mode", next);
    localStorage.setItem(KEY, next ? "1" : "0");
  };

  return (
    <Button
      variant={hidden ? "secondary" : "ghost"}
      size="icon"
      className="h-8 w-8"
      onClick={toggle}
      title={hidden ? "Mostrar importes en pantalla" : "Ocultar importes en pantalla"}
      aria-label={hidden ? "Mostrar importes" : "Ocultar importes"}
    >
      {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </Button>
  );
}
