"use client";

import { useEffect, useState } from "react";
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import { BRAND } from "../../../lib/brand";
import { reasonCodeLabel, statusLabel } from "../../../lib/applicationStatus";
import {
  CANCEL_REASONS,
  RESCHEDULE_REASONS,
  formatIST,
  reasonText,
  roundStatusMeta,
} from "../../../lib/interviews";
import { SCREENING_DECISIONS, optionLabel } from "../../../lib/hrScreening";
import { JOINING_STATUSES, OFFER_STATUSES } from "../../../lib/offers";

function reasonOf(event) {
  if (event.type === "interview_rescheduled") return reasonText(RESCHEDULE_REASONS, event.reasonCode);
  if (event.type === "interview_cancelled") return reasonText(CANCEL_REASONS, event.reasonCode);
  return reasonCodeLabel(event.reasonCode) || event.reasonCode;
}

function when(value) {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** One line of text for an event, e.g. "Status: New → Reviewed" */
function describe(event) {
  const level = event.detail ? `${event.detail}: ` : "";
  switch (event.type) {
    case "received":
      return "Application received";
    case "status":
      return `Status: ${statusLabel(event.fromValue) || "—"} → ${statusLabel(event.toValue)}`;
    case "interview_scheduled":
      return `${level}scheduled${event.toValue ? ` for ${formatIST(event.toValue)}` : ""}`;
    case "interview_rescheduled":
      return `${level}rescheduled from ${event.fromValue ? formatIST(event.fromValue) : "no date"} to ${
        event.toValue ? formatIST(event.toValue) : "no date"
      }`;
    case "interview_result":
      return `${level}result ${roundStatusMeta(event.fromValue).label} → ${roundStatusMeta(event.toValue).label}`;
    case "interview_cancelled":
      return `${level}cancelled`;
    case "interview_completed":
      return `${level}marked as completed`;
    case "offer":
      return event.fromValue
        ? `Offer: ${optionLabel(OFFER_STATUSES, event.fromValue)} → ${optionLabel(OFFER_STATUSES, event.toValue)}`
        : "Offer prepared (waiting for approval)";
    case "joining":
      return `Joining: ${optionLabel(JOINING_STATUSES, event.fromValue) || "Pending"} → ${optionLabel(
        JOINING_STATUSES,
        event.toValue,
      )}`;
    case "screening":
      return `HR telephonic screening: ${optionLabel(SCREENING_DECISIONS, event.fromValue) || "Pending"} → ${optionLabel(
        SCREENING_DECISIONS,
        event.toValue,
      )}`;
    case "interview_deleted":
      return `${level}deleted`;
    case "hired":
      return "Hired (Selected)";
    default:
      return event.type;
  }
}

const DOT_COLORS = {
  received: "#6b7280",
  status: BRAND.primary,
  interview_scheduled: "#1A9E96",
  interview_rescheduled: "#B45309",
  interview_result: "#1D5758",
  interview_cancelled: "#B91C1C",
  interview_completed: "#374151",
  screening: "#1A9E96",
  offer: "#047857",
  joining: "#047857",
  interview_deleted: "#B91C1C",
  hired: "#047857",
};

/** Timeline of everything that happened to an application. */
export default function ApplicationHistoryDialog({ open, applicationId, title, onClose }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !applicationId) return;
    let cancelled = false;
    setEvents(null);
    setError("");
    fetch(`/api/admin/applications/${applicationId}/history`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || "Could not load the history");
        if (!cancelled) setEvents(json.events || []);
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [open, applicationId]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle component="div" sx={{ pb: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <HistoryIcon sx={{ color: BRAND.primary }} />
          <Typography component="h2" sx={{ fontWeight: 800, fontSize: "1.15rem" }}>
            History
          </Typography>
        </Box>
        {title ? (
          <Typography sx={{ mt: 0.25, fontSize: "0.85rem", color: "#6b7280" }}>{title}</Typography>
        ) : null}
      </DialogTitle>
      <DialogContent dividers>
        {error ? (
          <Typography sx={{ color: "#b91c1c", fontSize: "0.88rem" }}>{error}</Typography>
        ) : events === null ? (
          <Box sx={{ py: 4, textAlign: "center" }}>
            <CircularProgress size={26} sx={{ color: BRAND.primary }} />
          </Box>
        ) : events.length === 0 ? (
          <Typography sx={{ color: "#6b7280", fontSize: "0.88rem" }}>
            No history yet. Changes made from now on will appear here.
          </Typography>
        ) : (
          <Box sx={{ position: "relative", pl: 2.5 }}>
            <Box sx={{ position: "absolute", left: 7, top: 6, bottom: 6, width: 2, bgcolor: "#e5e7eb" }} />
            {events.map((event) => (
              <Box key={event.id} sx={{ position: "relative", pb: 2, minWidth: 0 }}>
                <Box
                  sx={{
                    position: "absolute",
                    left: -22,
                    top: 4,
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    bgcolor: DOT_COLORS[event.type] || BRAND.primary,
                    border: "2px solid #fff",
                    boxShadow: "0 0 0 1px #e5e7eb",
                  }}
                />
                <Typography sx={{ fontWeight: 700, fontSize: "0.88rem", color: "#111", wordBreak: "break-word" }}>
                  {describe(event)}
                </Typography>
                {event.reasonCode ? (
                  <Typography sx={{ fontSize: "0.8rem", color: "#374151" }}>
                    Reason: {reasonOf(event)}
                  </Typography>
                ) : null}
                {event.remarks ? (
                  <Typography sx={{ fontSize: "0.8rem", color: "#4b5563", whiteSpace: "pre-line", wordBreak: "break-word" }}>
                    {event.remarks}
                  </Typography>
                ) : null}
                <Typography sx={{ mt: 0.25, fontSize: "0.72rem", color: "#9ca3af" }}>
                  {when(event.createdAt)} · {event.userName || "System"}
                </Typography>
              </Box>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Button onClick={onClose} sx={{ textTransform: "none", fontWeight: 700, color: BRAND.primary }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
