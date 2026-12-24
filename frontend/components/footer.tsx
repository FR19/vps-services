export default function Footer() {
  return (
    <footer className="no-print mt-28 border-t border-line">
      <div className="mx-auto flex max-w-page flex-col gap-2 px-5 py-8 text-sm text-muted sm:flex-row sm:justify-between sm:px-8">
        <p>© {new Date().getFullYear()} Fakhrur Razi</p>
        <a href="https://github.com/FR19/vps-services" className="hit self-start hover:text-fg">
          Source code on GitHub
        </a>
      </div>
    </footer>
  );
}
