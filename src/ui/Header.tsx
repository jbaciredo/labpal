import { GlovesModeSwitch } from "./GlovesModeSwitch.tsx";
import { SaveErrorNotice } from "./SaveErrorNotice.tsx";

export interface HeaderProps {
  title: string;
}

export function Header({ title }: HeaderProps) {
  return (
    <>
      <header className="flex h-(--header-height) items-center justify-between gap-4 border-b border-border-subtle bg-surface px-6">
        <h1 className="text-(length:--header-title-size) font-bold text-text">{title}</h1>
        <GlovesModeSwitch />
      </header>
      <SaveErrorNotice />
    </>
  );
}
