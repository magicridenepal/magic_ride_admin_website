import { BrandLogo } from "@/components/brand-logo";
import ConsoleNotFound from "./(console)/not-found";

/** Any URL that matches no route. */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-bg px-4">
      <BrandLogo size={44} />
      <div className="w-full">
        <ConsoleNotFound />
      </div>
    </main>
  );
}
