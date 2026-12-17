"use client";

import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CANCEL_REASONS, formatIST, levelLabel } from "../../../../lib/interviews";

/** Cancel an interview with a reason. The record and its history are kept. */
export default function CancelInterviewDialog({ open, round, candidateName, onClose, onSubmit }) {
  const [reason, setReason] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReason("");
    setRemarks("");
  }, [open]);

  const missing = !reason || (reason === "other" && !remarks.trim());

  async function handleCancel() {
    setSaving(true);
    const ok = await onSubmit({ status: "cancelled", cancelReason: reason, cancelRemarks: remarks.trim() });
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800, pb: 0.5 }}>Cancel {levelLabel(round)}?</DialogTitle>
      <DialogContent>
        <Typography sx={{ color: "#6b7280", fontSize: "0.88rem", mb: 2 }}>
          {candidateName}
          {round?.scheduledAt ? ` · ${formatIST(round.scheduledAt)}` : ""}. The interview stays in the record as
          Cancelled, and you can schedule this round again.
        </Typography>
        <Stack spacing={2}>
          <TextField select required label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}>
            {CANCEL_REASONS.map((r) => (
              <MenuItem key={r.value} value={r.value}>
                {r.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label={reason === "other" ? "Remarks (required)" : "Remarks (optional)"}
            multiline
            minRows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            inputProps={{ maxLength: 1000 }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} disabled={saving} sx={{ textTransform: "none", fontWeight: 600, color: "#4b5563" }}>
          Keep interview
        </Button>
        <Button
          onClick={handleCancel}
          disabled={saving || missing}
          variant="contained"
          disableElevation
          sx={{ textTransform: "none", fontWeight: 700, bgcolor: "#b91c1c", "&:hover": { bgcolor: "#991b1b" } }}
        >
          {saving ? "Cancelling..." : "Cancel interview"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
