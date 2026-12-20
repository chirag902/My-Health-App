
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PhoneCall } from "lucide-react";
import type { ReactNode } from "react";

function CallLink({
  number,
  label,
}: {
  number: string;
  label: string;
}) {
  return (
    <a
      href={`tel:${number.replace(/[^0-9+]/g, "")}`}
      className="inline-flex min-h-11 items-center font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-sm"
    >
      <PhoneCall className="mr-2 h-4 w-4" aria-hidden="true" />
      {label}
    </a>
  );
}

export function SosDialog({ children }: { children: ReactNode }) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        {children}
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <PhoneCall className="h-6 w-6 text-destructive" />
            Emergency Support — India
          </AlertDialogTitle>

          <AlertDialogDescription>
            If you or someone else is in immediate danger, call 112 now.
            Do not wait for an online response.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="my-4 space-y-3">
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <h3 className="font-semibold">
              Emergency Response — 112
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              India's nationwide emergency number for police, fire,
              ambulance and other urgent assistance.
            </p>
            <CallLink number="112" label="Call 112" />
          </div>

          <div className="rounded-lg border p-4">
            <h3 className="font-semibold">
              Mental Health Support — Tele-MANAS
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Free, confidential, 24×7 mental-health counselling
              and support.
            </p>
            <div className="mt-2 flex flex-col items-start gap-1">
              <CallLink number="14416" label="Call 14416" />
              <CallLink
                number="18008914416"
                label="Alternate number: 1800-891-4416"
              />
            </div>
          </div>

          <div className="rounded-lg border p-4">
            <h3 className="font-semibold">
              Ambulance — 102
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              National Ambulance Service.
            </p>
            <CallLink number="102" label="Call 102" />
          </div>

          <div className="rounded-lg border p-4">
            <h3 className="font-semibold">
              Additional Support
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Women in distress: 181
            </p>
            <CallLink number="181" label="Call Women Helpline 181" />

            <p className="mt-3 text-sm text-muted-foreground">
              Children in need of assistance: 1098
            </p>
            <CallLink number="1098" label="Call Child Helpline 1098" />
          </div>
        </div>

        <AlertDialogFooter>
          <AlertDialogAction>
            Close
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
