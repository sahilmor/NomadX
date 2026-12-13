import { useState } from "react";
import { Check, Copy, Link2, MessageCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { inviteLinkFor, useResetInviteCode } from "@/services/trip.service";

type Props = {
  tripId: string;
  tripTitle: string;
  inviteCode: string | null;
  isOwner: boolean;
};

/**
 * The growth loop: one link that gets the whole group into the trip,
 * whether or not they already have an account.
 */
const InviteLinkCard = ({ tripId, tripTitle, inviteCode, isOwner }: Props) => {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const resetCode = useResetInviteCode(tripId);

  if (!inviteCode) return null;

  const link = inviteLinkFor(inviteCode);
  const shareText = `Join "${tripTitle}" on NomadX so we can plan it together: ${link}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked: the field is selectable
    }
  };

  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: tripTitle, text: shareText, url: link });
        return;
      } catch {
        // user cancelled; fall through to WhatsApp
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener");
  };

  return (
    <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-3">
      <div className="flex items-start gap-3">
        <Link2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-semibold">Invite your group with a link</p>
          <p className="text-xs text-muted-foreground">
            Anyone with this link can join as an editor, and they can sign up on the
            spot. Drop it in your group chat.
          </p>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <Input
          readOnly
          value={link}
          className="text-xs"
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Invite link"
        />
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={copy}>
            {copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button type="button" size="sm" className="btn-coral" onClick={nativeShare}>
            <MessageCircle className="w-4 h-4 mr-1" />
            Share
          </Button>
        </div>
      </div>
      {isOwner && (
        <button
          type="button"
          className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
          disabled={resetCode.isPending}
          onClick={() =>
            resetCode.mutate(undefined, {
              onSuccess: () =>
                toast({
                  title: "Invite link reset",
                  description: "The old link no longer works.",
                }),
              onError: (e: Error) =>
                toast({ title: "Error", description: e.message, variant: "destructive" }),
            })
          }
        >
          <RefreshCw className={`w-3 h-3 mr-1 ${resetCode.isPending ? "animate-spin" : ""}`} />
          Reset link (stops the old one working)
        </button>
      )}
    </div>
  );
};

export default InviteLinkCard;
