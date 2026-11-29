// Printable documents: no app shell, always light, black on white.
export default function PrintLayout({ children }: LayoutProps<"/print">) {
  return <div className="light min-h-svh bg-white text-black [color-scheme:light]">{children}</div>;
}
