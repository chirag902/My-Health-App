import Image from "next/image";

import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Doctor } from "@/lib/types";
import { IS_MOCK_DIRECTORY } from "@/lib/mock-doctors";

interface DoctorCardProps {
  doctor: Doctor;
}

function getDoctorInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

/** Keep the source-provided title, but collapse accidental repeated prefixes. */
function normalizeDoctorName(name: string): string {
  return name.trim().replace(/^(?:Dr\.?\s*){2,}/i, "Dr. ");
}

export default function DoctorCard({ doctor }: DoctorCardProps) {
  const displayName = normalizeDoctorName(doctor.name);
  const initials = getDoctorInitials(displayName.replace(/^Dr\.?\s*/i, ""));
  const dataAiHint = displayName.trim().split(/\s+/).slice(0, 2).join(" ").toLowerCase();

  return (
    <Card className="group flex h-full flex-col overflow-hidden motion-surface hover:-translate-y-px hover:shadow-md focus-within:ring-2 focus-within:ring-primary/30">
      <CardHeader className="flex-row items-start gap-4 pb-4">
        <div className="relative shrink-0">
          {doctor.avatar ? (
            <Image
              src={doctor.avatar}
              alt={`Profile image of ${displayName}`}
              width={80}
              height={80}
              sizes="80px"
              className="h-20 w-20 rounded-full border-2 border-primary/20 object-cover transition-transform motion-duration-base ease-out group-hover:scale-[1.02]"
              data-ai-hint={`professional portrait ${dataAiHint}`}
            />
          ) : (
            <div
              className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-primary/20 bg-primary/10 text-lg font-semibold text-primary"
              aria-label={`Profile placeholder for ${displayName}`}
            >
              {initials}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-lg font-bold tracking-tight">{displayName}</h3>
          <p className="mt-0.5 text-sm font-medium text-primary">{doctor.specialty}</p>
          <p className="mt-2 text-xs text-muted-foreground">{doctor.location}</p>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-3">
        {IS_MOCK_DIRECTORY ? (
          <Badge variant="secondary" className="w-fit">Demo profile</Badge>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {Number.isFinite(doctor.rating) && doctor.rating > 0 && (
              <Badge variant="secondary">
                {doctor.rating.toFixed(1)} / 5 ({Math.max(0, doctor.reviews)} reviews)
              </Badge>
            )}
            {doctor.availableOnline && <Badge variant="outline">Online consultation</Badge>}
          </div>
        )}

        <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">
          {doctor.bio || "Profile description not available."}
        </p>
      </CardContent>

      <CardFooter className="border-t bg-muted/20 pt-4">
        {IS_MOCK_DIRECTORY ? (
          <p className="text-center text-xs leading-5 text-muted-foreground">
            Demonstration data only. This is not a real healthcare professional, and appointment booking is not available.
          </p>
        ) : (
          <p className="text-center text-xs text-muted-foreground">
            Contact and booking details will be shown when verified provider records are connected.
          </p>
        )}
      </CardFooter>
    </Card>
  );
}
