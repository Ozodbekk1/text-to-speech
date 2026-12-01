'use client';

import * as React from 'react';
import { toast } from 'sonner';
import type { Plan } from '@/lib/api/api.types';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export interface PlanDraft {
  id: string;
  name: string;
  priceMonthlyUsd: string;
  monthlyCharLimit: string;
  rpmLimit: string;
  maxCharsPerRequest: string;
  maxApiKeys: string;
  description: string;
  featuresText: string;
}

export function planToDraft(plan: Plan): PlanDraft {
  return {
    id: plan.id,
    name: plan.name,
    priceMonthlyUsd: String(plan.priceMonthlyUsd),
    monthlyCharLimit: String(plan.monthlyCharLimit),
    rpmLimit: String(plan.rpmLimit),
    maxCharsPerRequest: String(plan.maxCharsPerRequest),
    maxApiKeys: String(plan.maxApiKeys),
    description: plan.description,
    featuresText: plan.features.join('\n'),
  };
}

export function AdminPlanEditDialog({
  draft,
  saving,
  onDraftChange,
  onClose,
  onSave,
}: {
  draft: PlanDraft | null;
  saving: boolean;
  onDraftChange: (draft: PlanDraft) => void;
  onClose: () => void;
  onSave: (payload: {
    id: string;
    priceMonthlyCents: number;
    monthlyCharLimit: number;
    rpmLimit: number;
    maxCharsPerRequest: number;
    maxApiKeys: number;
    description: string;
    features: string[];
  }) => void;
}) {
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const handleReview = () => {
    if (!draft) return;
    const priceUsd = Number(draft.priceMonthlyUsd);
    const monthlyLimit = Number(draft.monthlyCharLimit);
    const rpm = Number(draft.rpmLimit);
    const maxPerReq = Number(draft.maxCharsPerRequest);
    const maxKeys = Number(draft.maxApiKeys);

    if (!Number.isFinite(priceUsd) || priceUsd < 0) {
      toast.error('Monthly price must be $0.00 or higher.');
      return;
    }
    if (!Number.isFinite(monthlyLimit) || monthlyLimit < 100) {
      toast.error('Monthly limit must be at least 100.');
      return;
    }
    if (!Number.isFinite(rpm) || rpm < 1) {
      toast.error('RPM limit must be at least 1.');
      return;
    }
    if (!Number.isFinite(maxPerReq) || maxPerReq < 100) {
      toast.error('Max chars per request must be at least 100.');
      return;
    }
    if (!Number.isFinite(maxKeys) || maxKeys < 1) {
      toast.error('Max API keys must be at least 1.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirm = () => {
    if (!draft) return;
    onSave({
      id: draft.id,
      priceMonthlyCents: Math.round(Number(draft.priceMonthlyUsd) * 100),
      monthlyCharLimit: Math.round(Number(draft.monthlyCharLimit)),
      rpmLimit: Math.round(Number(draft.rpmLimit)),
      maxCharsPerRequest: Math.round(Number(draft.maxCharsPerRequest)),
      maxApiKeys: Math.round(Number(draft.maxApiKeys)),
      description: draft.description.trim(),
      features: draft.featuresText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    });
    setConfirmOpen(false);
  };

  return (
    <>
      <Dialog
        open={Boolean(draft) && !confirmOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft ? `Edit ${draft.name} Plan` : ''}</DialogTitle>
            <DialogDescription>
              Update pricing and quota limits enforced by the backend.
            </DialogDescription>
          </DialogHeader>

          {draft && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="plan-price">Monthly Price (USD)</Label>
                  <Input
                    id="plan-price"
                    type="number"
                    min={0}
                    step={0.01}
                    value={draft.priceMonthlyUsd}
                    onChange={(e) =>
                      onDraftChange({ ...draft, priceMonthlyUsd: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="plan-rpm">RPM Limit</Label>
                  <Input
                    id="plan-rpm"
                    type="number"
                    min={1}
                    value={draft.rpmLimit}
                    onChange={(e) =>
                      onDraftChange({ ...draft, rpmLimit: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="plan-monthly">Monthly Limit</Label>
                  <Input
                    id="plan-monthly"
                    type="number"
                    min={100}
                    value={draft.monthlyCharLimit}
                    onChange={(e) =>
                      onDraftChange({
                        ...draft,
                        monthlyCharLimit: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="plan-req">Max Chars / Request</Label>
                  <Input
                    id="plan-req"
                    type="number"
                    min={100}
                    value={draft.maxCharsPerRequest}
                    onChange={(e) =>
                      onDraftChange({
                        ...draft,
                        maxCharsPerRequest: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label htmlFor="plan-keys">Max Active API Keys</Label>
                  <Input
                    id="plan-keys"
                    type="number"
                    min={1}
                    value={draft.maxApiKeys}
                    onChange={(e) =>
                      onDraftChange({ ...draft, maxApiKeys: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="plan-desc">Description</Label>
                <Input
                  id="plan-desc"
                  value={draft.description}
                  maxLength={200}
                  onChange={(e) =>
                    onDraftChange({ ...draft, description: e.target.value })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="plan-features">Features (one per line)</Label>
                <Textarea
                  id="plan-features"
                  rows={4}
                  value={draft.featuresText}
                  onChange={(e) =>
                    onDraftChange({ ...draft, featuresText: e.target.value })
                  }
                />
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button onClick={handleReview}>Review &amp; Save</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={confirmOpen && Boolean(draft)}
        onOpenChange={(open) => {
          if (!open && !saving) setConfirmOpen(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Save changes to {draft?.name} plan?</AlertDialogTitle>
            <AlertDialogDescription>
              Updated limits and pricing take effect immediately for all users on this plan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Back</AlertDialogCancel>
            <AlertDialogAction disabled={saving} onClick={handleConfirm}>
              {saving ? 'Saving...' : 'Save Plan Changes'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
