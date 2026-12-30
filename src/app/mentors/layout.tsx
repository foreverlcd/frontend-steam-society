import type { ReactNode } from "react";
import { CatalogShell } from "@/components/layout/catalog-shell";

export default function MentorsLayout({ children }: { children: ReactNode }) {
  return <CatalogShell>{children}</CatalogShell>;
}
