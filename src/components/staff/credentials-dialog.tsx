"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Credentials } from "@/lib/actions/staff";

/** Shows a temporary password once. It is never stored or shown again. */
export function CredentialsDialog({
  credentials,
  reason,
  onClose,
}: {
  credentials: Credentials | null;
  reason: "new" | "reset";
  onClose: () => void;
}) {
  const [copied, setCopied] = React.useState<"password" | "message" | null>(null);

  const copy = async (what: "password" | "message") => {
    if (!credentials) return;
    const first = credentials.fullName.split(" ")[0];
    const text =
      what === "password"
        ? credentials.temporaryPassword
        : `Hi ${first}, here are your Tent of Life sign-in details.\n\n` +
          `Website: ${window.location.origin}/login\n` +
          `Email: ${credentials.email}\n` +
          `Temporary password: ${credentials.temporaryPassword}\n\n` +
          `You'll choose your own password when you first sign in.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it manually.");
    }
  };

  return (
    <Dialog open={!!credentials} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        {credentials ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {reason === "new" ? `${credentials.fullName} can now sign in` : "Password reset"}
              </DialogTitle>
              <DialogDescription>
                Give them these details in person or by private message. The temporary password is shown only once;
                they&apos;ll replace it the first time they sign in.
              </DialogDescription>
            </DialogHeader>
            <dl className="space-y-3 rounded-md border bg-muted/40 p-4">
              <div>
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd className="font-medium break-all">{credentials.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Temporary password</dt>
                <dd className="flex items-center justify-between gap-3">
                  <span className="font-mono text-lg tracking-wide select-all">{credentials.temporaryPassword}</span>
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => copy("password")}>
                    {copied === "password" ? <Check /> : <Copy />}
                    {copied === "password" ? "Copied" : "Copy"}
                  </Button>
                </dd>
              </div>
            </dl>
            <DialogFooter className="gap-2 sm:justify-between">
              <Button variant="outline" onClick={() => copy("message")} className="gap-1.5">
                {copied === "message" ? <Check /> : <Copy />}
                {copied === "message" ? "Message copied" : "Copy as a message"}
              </Button>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
