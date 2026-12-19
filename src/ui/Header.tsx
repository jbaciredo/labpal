export interface HeaderProps {
  title: string;
}

export function Header({ title }: HeaderProps) {
  return (
    <header className="flex h-(--header-height) items-center border-b border-border-subtle bg-surface px-6">
      <h1 className="text-2xl font-bold text-text">{title}</h1>
    </header>
  );
}
