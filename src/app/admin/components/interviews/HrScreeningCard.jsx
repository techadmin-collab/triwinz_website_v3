"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  FormControlLabel,
  MenuItem,
  Paper,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import PhoneInTalkOutlinedIcon from "@mui/icons-material/PhoneInTalkOutlined";
import { toast } from "react-hot-toast";
import { BRAND, brandButtonSx } from "../../../../lib/brand";
import { REJECTION_REASONS } from "../../../../lib/applicationStatus";
import { CALL_STATUSES, CTC_TYPES, SCREENING_DECISIONS, decisionMeta } from "../../../../lib/hrScreening";

// ISO date -> "YYYY-MM-DD" in India time, for <input type="date">
function toDateInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function formFrom(screening) {
  return {
    dateCalled: toDateInput(screening?.dateCalled),
    callStatus: screening?.callStatus || "",
    screeningDate: toDateInput(screening?.screeningDate),
    currentCtc: screening?.currentCtc || "",
    currentCtcType: screening?.currentCtcType || "",
    expectedCtc: screening?.expectedCtc || "",
    noticePeriod: screening?.noticePeriod || "",
    remarks: screening?.remarks || "",
    nextFollowUpDate: toDateInput(screening?.nextFollowUpDate),
    decision: screening?.decision || "pending",
    decisionReasonCode: screening?.decisionReasonCode || "",
    assignedHr: screening?.assignedHr || "",
  };
}

const grid = {
  display: "grid",
  gap: 1.75,
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
};

/**
 * HR telephonic screening for one application (HR requirements, section 4).
 * Technical Round 1 can be scheduled once the decision is "Shortlisted".
 *  - decisionLocked: Technical Round 1 is already scheduled
 *  - canReject: admins reject; for staff a "Rejected" decision marks the candidate for rejection
 */
export default function HrScreeningCard({ applicationId, screening, decisionLocked, canReject, onSaved }) {
  const initial = useMemo(() => formFrom(screening), [screening]);
  const [form, setForm] = useState(initial);
  const [sendEmail, setSendEmail] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(initial);
    setSendEmail(false);
  }, [initial]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const decisionChanged = form.decision !== initial.decision;
  const meta = decisionMeta(initial.decision);

  async function save() {
    if (form.decision === "rejected" && !form.decisionReasonCode) {
      toast.error("Please choose a reason for rejecting");
      return;
    }
    if ((form.decision === "rejected" || form.decision === "on_hold") && !form.remarks.trim()) {
      toast.error("Please add remarks for this decision");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/interviews/${applicationId}/screening`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, sendRejectionEmail: form.decision === "rejected" && sendEmail }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not save the screening");
      toast.success(
        decisionChanged && form.decision === "shortlisted"
          ? "Screening saved. You can now schedule Technical Round 1."
          : "Screening saved",
      );
      onSaved?.(json);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper elevation={0} sx={{ p: { xs: 1.75, sm: 2.25 }, mb: 3, borderRadius: 2.5, border: "1px solid #e8eaed", bgcolor: "#fff" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 0.5 }}>
        <PhoneInTalkOutlinedIcon sx={{ color: BRAND.primary }} />
        <Typography sx={{ fontWeight: 800, color: "#111", flex: 1, minWidth: 0 }}>HR telephonic screening</Typography>
        <Chip size="small" label={meta.label} sx={{ fontWeight: 800, bgcolor: meta.bg, color: meta.color }} />
      </Box>
      <Typography sx={{ fontSize: "0.8rem", color: "#6b7280", mb: 2 }}>
        {screening?.updatedBy
          ? `Last updated by ${screening.updatedBy} on ${new Date(screening.updatedAt).toLocaleDateString()}.`
          : "Record the HR call. Technical Round 1 can be scheduled after the decision is Shortlisted."}
      </Typography>

      <Box sx={grid}>
        <TextField
          type="date"
          size="small"
          label="Date called"
          value={form.dateCalled}
          onChange={(e) => set("dateCalled", e.target.value)}
          InputLabelProps={{ shrink: true }}
        />
        <TextField select size="small" label="Call status" value={form.callStatus} onChange={(e) => set("callStatus", e.target.value)}>
          <MenuItem value="">
            <em>Not set</em>
          </MenuItem>
          {CALL_STATUSES.map((o) => (
            <MenuItem key={o.value} value={o.value}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          type="date"
          size="small"
          label="Screening date"
          value={form.screeningDate}
          onChange={(e) => set("screeningDate", e.target.value)}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          size="small"
          label="Assigned HR"
          value={form.assignedHr}
          onChange={(e) => set("assignedHr", e.target.value)}
          inputProps={{ maxLength: 120 }}
        />
        <Box sx={{ display: "flex", gap: 1, minWidth: 0 }}>
          <TextField
            size="small"
            label="Current / previous CTC"
            placeholder="e.g. 25,000"
            value={form.currentCtc}
            onChange={(e) => set("currentCtc", e.target.value)}
            inputProps={{ maxLength: 60 }}
            sx={{ flex: 1, minWidth: 0 }}
          />
          <TextField
            select
            size="small"
            label="Type"
            value={form.currentCtcType}
            onChange={(e) => set("currentCtcType", e.target.value)}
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
          size="small"
          label="Expected CTC"
          placeholder="e.g. 4.5 LPA"
          value={form.expectedCtc}
          onChange={(e) => set("expectedCtc", e.target.value)}
          inputProps={{ maxLength: 60 }}
        />
        <TextField
          size="small"
          label="Notice period"
          placeholder="e.g. 30 days / Immediate"
          value={form.noticePeriod}
          onChange={(e) => set("noticePeriod", e.target.value)}
          inputProps={{ maxLength: 60 }}
        />
        <TextField
          type="date"
          size="small"
          label="Next follow-up date"
          value={form.nextFollowUpDate}
          onChange={(e) => set("nextFollowUpDate", e.target.value)}
          InputLabelProps={{ shrink: true }}
        />
      </Box>

      <TextField
        fullWidth
        multiline
        minRows={2}
        size="small"
        label={form.decision === "rejected" || form.decision === "on_hold" ? "Remarks (required)" : "Remarks"}
        value={form.remarks}
        onChange={(e) => set("remarks", e.target.value)}
        inputProps={{ maxLength: 2000 }}
        sx={{ mt: 1.75 }}
      />

      <Typography sx={{ mt: 2, mb: 0.75, fontSize: "0.82rem", fontWeight: 700, color: "#374151" }}>Decision</Typography>
      <ToggleButtonGroup
        exclusive
        value={form.decision}
        onChange={(_, v) => v && set("decision", v)}
        disabled={decisionLocked}
        sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: 1 }}
      >
        {SCREENING_DECISIONS.map((d) => (
          <ToggleButton
            key={d.value}
            value={d.value}
            sx={{
              textTransform: "none",
              fontWeight: 700,
              fontSize: "0.84rem",
              borderRadius: "10px !important",
              border: "1px solid #e5e7eb !important",
              color: "#4b5563",
              "&.Mui-selected, &.Mui-selected:hover": { bgcolor: d.bg, color: d.color, borderColor: `${d.color} !important` },
            }}
          >
            {d.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {decisionLocked ? (
        <Typography sx={{ mt: 0.75, fontSize: "0.75rem", color: "#6b7280" }}>
          Technical Round 1 is scheduled, so the screening decision is locked.
        </Typography>
      ) : null}

      {form.decision === "rejected" && decisionChanged ? (
        <Box sx={{ mt: 1.75 }}>
          <TextField
            select
            fullWidth
            size="small"
            required
            label="Reason"
            value={form.decisionReasonCode}
            onChange={(e) => set("decisionReasonCode", e.target.value)}
          >
            {REJECTION_REASONS.map((o) => (
              <MenuItem key={o.value} value={o.value}>
                {o.label}
              </MenuItem>
            ))}
          </TextField>
          {canReject ? (
            <FormControlLabel
              sx={{ mt: 0.5 }}
              control={<Checkbox checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />}
              label="Also send the candidate the rejection email"
            />
          ) : (
            <Alert severity="info" sx={{ mt: 1.25 }}>
              Only admins can reject. The candidate will be <b>Marked for rejection</b> for an admin to confirm.
            </Alert>
          )}
        </Box>
      ) : null}

      <Box sx={{ mt: 2, display: "flex", justifyContent: "flex-end", gap: 1, flexWrap: "wrap" }}>
        {dirty ? (
          <Button onClick={() => setForm(initial)} disabled={saving} sx={{ textTransform: "none", fontWeight: 600, color: "#4b5563" }}>
            Discard changes
          </Button>
        ) : null}
        <Button
          variant="contained"
          disableElevation
          onClick={save}
          disabled={saving || !dirty}
          sx={{ ...brandButtonSx, fontWeight: 700, px: 2.5 }}
        >
          {saving ? "Saving..." : "Save screening"}
        </Button>
      </Box>
    </Paper>
  );
}
