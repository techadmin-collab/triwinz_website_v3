"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  MenuItem,
  Paper,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import HandshakeOutlinedIcon from "@mui/icons-material/HandshakeOutlined";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import { toast } from "react-hot-toast";
import { BRAND, brandButtonSx } from "../../../../lib/brand";
import { CTC_TYPES, optionLabel } from "../../../../lib/hrScreening";
import {
  JOINING_STATUSES,
  OFFER_RESPONSES,
  joiningStatusMeta,
  offerStatusMeta,
} from "../../../../lib/offers";

// ISO date -> "YYYY-MM-DD" in India time, for <input type="date">
function toDateInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function showDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

const STEPS = ["Prepare", "Approve", "Release", "Response", "Joining"];

/** Index of the current step (all done = STEPS.length) and whether the process stopped there */
function progressOf(offer) {
  if (!offer) return { current: 0, stopped: false };
  switch (offer.status) {
    case "draft":
      return { current: 1, stopped: false };
    case "approved":
      return { current: 2, stopped: false };
    case "released":
      return { current: 3, stopped: false };
    case "declined":
    case "withdrawn":
      return { current: 3, stopped: true };
    case "accepted":
      if (offer.joiningStatus === "joined") return { current: STEPS.length, stopped: false };
      return { current: 4, stopped: offer.joiningStatus === "dropped_out" };
    default:
      return { current: 0, stopped: false };
  }
}

function Steps({ offer }) {
  const { current, stopped } = progressOf(offer);
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 2.25, overflowX: "auto", pb: 0.5 }}>
      {STEPS.map((label, i) => {
        const done = i < current;
        const here = i === current;
        const failed = here && stopped;
        const color = failed ? "#B91C1C" : done ? "#047857" : here ? BRAND.primary : "#9ca3af";
        return (
          <Box key={label} sx={{ display: "flex", alignItems: "center", gap: 0.5, flex: i < STEPS.length - 1 ? "1 0 auto" : "0 0 auto" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexShrink: 0 }}>
              <Box
                sx={{
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "0.72rem",
                  fontWeight: 800,
                  color: done || here ? "#fff" : "#6b7280",
                  bgcolor: done || here ? color : "#f3f4f6",
                }}
              >
                {failed ? <CloseIcon sx={{ fontSize: 14 }} /> : done ? <CheckIcon sx={{ fontSize: 14 }} /> : i + 1}
              </Box>
              <Typography sx={{ fontSize: "0.78rem", fontWeight: here ? 800 : 600, color: done || here ? "#111" : "#9ca3af" }}>
                {label}
              </Typography>
            </Box>
            {i < STEPS.length - 1 ? (
              <Box sx={{ flex: 1, minWidth: 12, height: 2, borderRadius: 1, bgcolor: done ? "#6EE7B7" : "#e5e7eb" }} />
            ) : null}
          </Box>
        );
      })}
    </Box>
  );
}

function Fact({ label, value }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: "0.7rem", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.04em" }}>
        {label}
      </Typography>
      <Typography sx={{ fontSize: "0.88rem", fontWeight: 600, color: "#111", wordBreak: "break-word" }}>{value || "—"}</Typography>
    </Box>
  );
}

const grid = {
  display: "grid",
  gap: 1.75,
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
};

const toggleSx = (meta) => ({
  textTransform: "none",
  fontWeight: 700,
  fontSize: "0.84rem",
  borderRadius: "10px !important",
  border: "1px solid #e5e7eb !important",
  color: "#4b5563",
  "&.Mui-selected, &.Mui-selected:hover": {
    bgcolor: meta?.bg || "#E6F7F6",
    color: meta?.color || BRAND.primary,
    borderColor: `${meta?.color || BRAND.primary} !important`,
  },
});

/**
 * Offer & joining for a Selected candidate (HR requirements, section 4):
 * prepare -> admin approval -> release -> candidate's response -> joining.
 */
export default function OfferCard({ applicationId, offer, isAdmin, legacyTerms, onSaved }) {
  const details = useMemo(
    () => ({
      offeredCtc: offer?.offeredCtc || "",
      ctcType: offer?.ctcType || "",
      expectedJoiningDate: toDateInput(offer?.expectedJoiningDate),
      remarks: offer?.remarks || "",
    }),
    [offer],
  );
  const [form, setForm] = useState(details);
  const [releaseDate, setReleaseDate] = useState(toDateInput(new Date()));
  const [response, setResponse] = useState({ response: "", responseDate: "", responseRemarks: "" });
  const [joining, setJoining] = useState({ joiningStatus: "pending", expectedJoiningDate: "", actualJoiningDate: "", joiningRemarks: "" });
  const [changingResponse, setChangingResponse] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(details);
    setReleaseDate(toDateInput(new Date()));
    setChangingResponse(false);
    setResponse({
      response: ["accepted", "declined", "withdrawn"].includes(offer?.status) ? offer.status : "accepted",
      responseDate: toDateInput(offer?.responseDate) || toDateInput(new Date()),
      responseRemarks: offer?.responseRemarks || "",
    });
    setJoining({
      joiningStatus: offer?.joiningStatus || "pending",
      expectedJoiningDate: toDateInput(offer?.expectedJoiningDate),
      actualJoiningDate: toDateInput(offer?.actualJoiningDate),
      joiningRemarks: offer?.joiningRemarks || "",
    });
  }, [details, offer]);

  const status = offer?.status || null;
  const editable = !status || status === "draft" || status === "approved";
  const dirty = JSON.stringify(form) !== JSON.stringify(details);
  const statusMeta = offerStatusMeta(status);
  const joinMeta = status === "accepted" ? joiningStatusMeta(offer.joiningStatus) : null;

  async function send(payload, message) {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/interviews/${applicationId}/offer`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not save the offer");
      toast.success(message);
      onSaved?.(json);
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper elevation={0} sx={{ p: { xs: 1.75, sm: 2.25 }, mb: 3, borderRadius: 2.5, border: "1px solid #A7F3D0", bgcolor: "#fff" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 0.5 }}>
        <HandshakeOutlinedIcon sx={{ color: "#047857" }} />
        <Typography sx={{ fontWeight: 800, color: "#111", flex: 1, minWidth: 0 }}>Offer &amp; joining</Typography>
        {statusMeta ? <Chip size="small" label={statusMeta.label} sx={{ fontWeight: 800, bgcolor: statusMeta.bg, color: statusMeta.color }} /> : null}
        {joinMeta ? (
          <Chip size="small" label={`Joining: ${joinMeta.label}`} sx={{ fontWeight: 800, bgcolor: joinMeta.bg, color: joinMeta.color }} />
        ) : null}
      </Box>
      <Typography sx={{ fontSize: "0.8rem", color: "#6b7280", mb: 2 }}>
        Selected in the Management Round. Prepare the offer, get it approved by an admin, release it, then record the
        candidate&apos;s response and joining.
      </Typography>

      <Steps offer={offer} />

      {legacyTerms && !offer ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          Hiring terms recorded earlier: <span style={{ whiteSpace: "pre-line" }}>{legacyTerms}</span>
        </Alert>
      ) : null}

      {/* 1-3: prepare, approve, release */}
      {editable ? (
        <>
          <Box sx={grid}>
            <Box sx={{ display: "flex", gap: 1, minWidth: 0 }}>
              <TextField
                size="small"
                required
                label="Offered CTC"
                placeholder="e.g. 4.5 LPA"
                value={form.offeredCtc}
                onChange={(e) => setForm((f) => ({ ...f, offeredCtc: e.target.value }))}
                inputProps={{ maxLength: 100 }}
                sx={{ flex: 1, minWidth: 0 }}
              />
              <TextField
                select
                size="small"
                label="Type"
                value={form.ctcType}
                onChange={(e) => setForm((f) => ({ ...f, ctcType: e.target.value }))}
                sx={{ width: 150, flexShrink: 0 }}
              >
                <MenuItem value="">
                  <em>Not set</em>
                </MenuItem>
                {CTC_TYPES.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {o.label}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
            <TextField
              type="date"
              size="small"
              label="Expected joining date"
              value={form.expectedJoiningDate}
              onChange={(e) => setForm((f) => ({ ...f, expectedJoiningDate: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
          </Box>
          <TextField
            fullWidth
            multiline
            minRows={2}
            size="small"
            label="Offer notes"
            placeholder="e.g. Probation period, benefits, other conditions"
            value={form.remarks}
            onChange={(e) => setForm((f) => ({ ...f, remarks: e.target.value }))}
            inputProps={{ maxLength: 2000 }}
            sx={{ mt: 1.75 }}
          />

          {status === "draft" && !isAdmin ? (
            <Alert severity="warning" sx={{ mt: 2 }}>
              Waiting for an admin to approve this offer.
            </Alert>
          ) : null}
          {status === "approved" ? (
            <Alert severity="success" sx={{ mt: 2 }}>
              Approved by {offer.approvedBy || "an admin"} on {showDate(offer.approvedAt)}.
              {!isAdmin ? " Changing the details will send it for approval again." : ""}
            </Alert>
          ) : null}

          <Box sx={{ mt: 2, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            {!status || dirty ? (
              <Button
                variant={status ? "outlined" : "contained"}
                disableElevation
                disabled={saving || !form.offeredCtc.trim()}
                onClick={() => send({ action: "save", ...form }, status ? "Offer updated" : "Offer prepared")}
                sx={status ? { textTransform: "none", fontWeight: 700 } : { ...brandButtonSx, fontWeight: 700, px: 2.5 }}
              >
                {status ? "Save changes" : "Prepare offer"}
              </Button>
            ) : null}
            {status === "draft" && isAdmin && !dirty ? (
              <Button
                variant="contained"
                disableElevation
                disabled={saving}
                onClick={() => send({ action: "approve" }, "Offer approved")}
                sx={{ ...brandButtonSx, fontWeight: 700, px: 2.5 }}
              >
                Approve offer
              </Button>
            ) : null}
            {status === "approved" && !dirty ? (
              <>
                <TextField
                  type="date"
                  size="small"
                  label="Release date"
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                  sx={{ width: 170 }}
                />
                <Button
                  variant="contained"
                  disableElevation
                  disabled={saving}
                  onClick={() => send({ action: "release", releaseDate }, "Offer released")}
                  sx={{ ...brandButtonSx, fontWeight: 700, px: 2.5 }}
                >
                  Release offer
                </Button>
              </>
            ) : null}
          </Box>
        </>
      ) : (
        <Box sx={{ ...grid, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" } }}>
          <Fact
            label="Offered CTC"
            value={`${offer.offeredCtc}${offer.ctcType ? ` (${optionLabel(CTC_TYPES, offer.ctcType)})` : ""}`}
          />
          <Fact label="Approved by" value={offer.approvedBy ? `${offer.approvedBy}, ${showDate(offer.approvedAt)}` : "—"} />
          <Fact label="Released on" value={showDate(offer.releaseDate)} />
          <Fact label="Expected joining" value={showDate(offer.expectedJoiningDate)} />
          {offer.remarks ? (
            <Box sx={{ gridColumn: "1 / -1" }}>
              <Fact label="Offer notes" value={offer.remarks} />
            </Box>
          ) : null}
        </Box>
      )}

      {/* 4: candidate's response */}
      {status === "released" || changingResponse ? (
        <Box sx={{ mt: 2.25, pt: 2, borderTop: "1px solid #eef1f1" }}>
          <Typography sx={{ fontWeight: 800, fontSize: "0.9rem", color: "#111", mb: 1 }}>Candidate&apos;s response</Typography>
          <ToggleButtonGroup
            exclusive
            value={response.response}
            onChange={(_, v) => v && setResponse((r) => ({ ...r, response: v }))}
            sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1, mb: 1.75 }}
          >
            {OFFER_RESPONSES.map((o) => (
              <ToggleButton key={o.value} value={o.value} sx={toggleSx(offerStatusMeta(o.value))}>
                {o.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Box sx={grid}>
            <TextField
              type="date"
              size="small"
              label={response.response === "accepted" ? "Acceptance date" : "Date"}
              value={response.responseDate}
              onChange={(e) => setResponse((r) => ({ ...r, responseDate: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
          </Box>
          <TextField
            fullWidth
            multiline
            minRows={2}
            size="small"
            label={response.response === "accepted" ? "Remarks" : "Remarks (required)"}
            value={response.responseRemarks}
            onChange={(e) => setResponse((r) => ({ ...r, responseRemarks: e.target.value }))}
            inputProps={{ maxLength: 2000 }}
            sx={{ mt: 1.75 }}
          />
          {response.response !== "accepted" ? (
            <Typography sx={{ mt: 0.75, fontSize: "0.75rem", color: "#6b7280" }}>
              The candidate will be marked as Withdrawn.
            </Typography>
          ) : null}
          <Box sx={{ mt: 1.75, display: "flex", justifyContent: "flex-end", gap: 1 }}>
            {changingResponse ? (
              <Button onClick={() => setChangingResponse(false)} disabled={saving} sx={{ textTransform: "none", color: "#4b5563" }}>
                Cancel
              </Button>
            ) : null}
            <Button
              variant="contained"
              disableElevation
              disabled={saving || (response.response !== "accepted" && !response.responseRemarks.trim())}
              onClick={() => send({ action: "response", ...response }, "Response saved")}
              sx={{ ...brandButtonSx, fontWeight: 700, px: 2.5 }}
            >
              Save response
            </Button>
          </Box>
        </Box>
      ) : null}

      {["declined", "withdrawn"].includes(status) && !changingResponse ? (
        <Alert
          severity="error"
          sx={{ mt: 2 }}
          action={
            <Button size="small" color="inherit" onClick={() => setChangingResponse(true)} sx={{ textTransform: "none", fontWeight: 700 }}>
              Change
            </Button>
          }
        >
          Offer {status} on {showDate(offer.responseDate)}.{offer.responseRemarks ? ` ${offer.responseRemarks}` : ""}
        </Alert>
      ) : null}

      {/* 5: joining */}
      {status === "accepted" && !changingResponse ? (
        <Box sx={{ mt: 2.25, pt: 2, borderTop: "1px solid #eef1f1" }}>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1 }}>
            <Typography sx={{ fontWeight: 800, fontSize: "0.9rem", color: "#111" }}>
              Joining
              <Typography component="span" sx={{ ml: 1, fontSize: "0.78rem", fontWeight: 500, color: "#6b7280" }}>
                Accepted on {showDate(offer.responseDate)}
              </Typography>
            </Typography>
            {!offer.actualJoiningDate ? (
              <Button size="small" onClick={() => setChangingResponse(true)} sx={{ textTransform: "none", fontWeight: 700, color: "#6b7280" }}>
                Change response
              </Button>
            ) : null}
          </Box>
          <ToggleButtonGroup
            exclusive
            value={joining.joiningStatus}
            onChange={(_, v) => v && setJoining((j) => ({ ...j, joiningStatus: v }))}
            sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1, mb: 1.75 }}
          >
            {JOINING_STATUSES.map((o) => (
              <ToggleButton key={o.value} value={o.value} sx={toggleSx(o)}>
                {o.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Box sx={grid}>
            <TextField
              type="date"
              size="small"
              label="Expected joining date"
              value={joining.expectedJoiningDate}
              onChange={(e) => setJoining((j) => ({ ...j, expectedJoiningDate: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              type="date"
              size="small"
              label={joining.joiningStatus === "joined" ? "Actual joining date (required)" : "Actual joining date"}
              value={joining.actualJoiningDate}
              onChange={(e) => setJoining((j) => ({ ...j, actualJoiningDate: e.target.value }))}
              InputLabelProps={{ shrink: true }}
              disabled={joining.joiningStatus !== "joined"}
            />
          </Box>
          <TextField
            fullWidth
            multiline
            minRows={2}
            size="small"
            label={joining.joiningStatus === "dropped_out" ? "Remarks (required)" : "Remarks"}
            value={joining.joiningRemarks}
            onChange={(e) => setJoining((j) => ({ ...j, joiningRemarks: e.target.value }))}
            inputProps={{ maxLength: 2000 }}
            sx={{ mt: 1.75 }}
          />
          {joining.joiningStatus === "dropped_out" ? (
            <Typography sx={{ mt: 0.75, fontSize: "0.75rem", color: "#6b7280" }}>
              The candidate will be marked as Withdrawn.
            </Typography>
          ) : null}
          <Box sx={{ mt: 1.75, display: "flex", justifyContent: "flex-end" }}>
            <Button
              variant="contained"
              disableElevation
              disabled={
                saving ||
                (joining.joiningStatus === "joined" && !joining.actualJoiningDate) ||
                (joining.joiningStatus === "dropped_out" && !joining.joiningRemarks.trim())
              }
              onClick={() => send({ action: "joining", ...joining }, "Joining saved")}
              sx={{ ...brandButtonSx, fontWeight: 700, px: 2.5 }}
            >
              Save joining
            </Button>
          </Box>
        </Box>
      ) : null}
    </Paper>
  );
}
