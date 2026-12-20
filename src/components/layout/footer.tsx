
export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t bg-background">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center gap-3 px-4 py-6 text-center text-muted-foreground sm:px-6 lg:px-10">
      <p className="text-sm font-medium">
  &copy; {currentYear} MyHealthApp. All rights reserved.
</p>

<nav
  aria-label="Legal"
  className="flex items-center gap-4 text-xs"
>
  <a
    className="underline underline-offset-4 hover:text-foreground"
    href="/privacy"
  >
    Privacy Policy
  </a>

  <a
    className="underline underline-offset-4 hover:text-foreground"
    href="/terms"
  >
    Terms of Use
  </a>
</nav>

        <p className="mx-auto max-w-2xl text-xs leading-5">
          This application provides informational insights only and does not
          replace professional medical advice, diagnosis, or treatment.
        </p>
      </div>
    </footer>
  );
}
