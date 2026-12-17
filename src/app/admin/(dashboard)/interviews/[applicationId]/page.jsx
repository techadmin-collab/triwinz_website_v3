"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Paper,
  Rating,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import AddIcon from "@mui/icons-material/Add";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import EventBusyOutlinedIcon from "@mui/icons-material/EventBusyOutlined";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import VideocamOutlinedIcon from "@mui/icons-material/VideocamOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import { toast } from "react-hot-toast";
import ResumePreviewDialog from "../../../components/ResumePreviewDialog";
import RoundDialog from "../../../components/interviews/RoundDialog";
import ResultDialog from "../../../components/interviews/ResultDialog";
import CancelInterviewDialog from "../../../components/interviews/CancelInterviewDialog";
import HrScreeningCard from "../../../components/interviews/HrScreeningCard";
import OfferCard from "../../../components/interviews/OfferCard";
import StageChip from "../../../components/interviews/StageChip";
import PanelFeedbackList from "../../../components/interviews/PanelFeedbackList";
import InterviewChecklist from "../../../components/interviews/InterviewChecklist";
import InterviewNotes from "../../../components/interviews/InterviewNotes";
import ApplicationHistoryDialog from "../../../components/ApplicationHistoryDialog";
import HistoryIcon from "@mui/icons-material/History";
import {
  CANCEL_REASONS,
  RESCHEDULE_REASONS,
  decisionLabel,
  formatDateTime,
  formatIST,
  interviewStatusOf,
  levelLabel,
  liveRounds,
  modeLabel,
  nextRoundType,
  reasonText,
  roundShort,
  roundStatusMeta,
  roundTypeMeta,
} from "../../../../../lib/interviews";
import { brandButtonSx, BRAND } from "../../../../../lib/brand";

const outlineBtn = {
  textTransform: "none",
  fontWeight: 700,
  color: BRAND.primary,
  border: "1px solid rgba(29, 87, 88, 0.25)",
  "&:hover": { bgcolor: "#E6F7F6" },
};

function ModeIcon({ mode }) {
  if (mode === "in_person") return <PlaceOutlinedIcon sx={{ fontSize: 17 }} />;
  if (mode === "hybrid") return <GroupsOutlinedIcon sx={{ fontSize: 17 }} />;
  if (mode === "phone") return <PhoneOutlinedIcon sx={{ fontSize: 17 }} />;
  return <VideocamOutlinedIcon sx={{ fontSize: 17 }} />;
}

export default function CandidateInterviewsPage() {
  const { applicationId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [roundDialog, setRoundDialog] = useState(null); // { level, round? }
  const [resultRound, setResultRound] = useState(null);
  const [cancelRound, setCancelRound] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [hiring, setHiring] = useState(false);
  const [hireDialog, setHireDialog] = useState(null); // { editing: bool }
  const [hiringTerms, setHiringTerms] = useState("");
  const [resumeView, setResumeView] = useState(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/interviews/${applicationId}`);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error || "Failed to load candidate", { duration: 8000 });
      setLoading(false);
      return;
    }
    setData(await res.json());
    setLoading(false);
  }, [applicationId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <Box sx={{ py: 10, textAlign: "center" }}>
        <CircularProgress size={28} sx={{ color: BRAND.primary }} />
      </Box>
    );
  }
  if (!data) {
    return (
      <Box sx={{ py: 8, textAlign: "center" }}>
        <Typography sx={{ mb: 2 }}>Candidate not found.</Typography>
        <Button component={Link} href="/admin/interviews" sx={outlineBtn}>
          Back to interviews
        </Button>
      </Box>
    );
  }

  const { application, rounds, interviewers, stage, screening, canReject, offer } = data;
  const live = liveRounds(rounds);
  const latest = live[live.length - 1] || null; // latest round that wasn't cancelled
  const lastRound = rounds[rounds.length - 1] || null;
  const closed = ["selected", "rejected", "archived", "duplication"].includes(application.status);
  // HR screening -> Technical Round 1 -> Technical Round 2 (offline) -> Management Round
  const nextType = nextRoundType(rounds); // round type | null (all done) | false (no decision yet)
  const screeningShortlisted = screening?.decision === "shortlisted";
  const canAddLevel = !closed && Boolean(nextType) && (live.length > 0 || screeningShortlisted);
  const canHire = !closed && nextType === null;
  const nextLevel = (lastRound?.level || 0) + 1;
  const nextMeta = roundTypeMeta(nextType || "");

  // e.g. "Emails sent to the candidate and 2 panel members" / what didn't go out
  function showEmailSummary(emails) {
    if (!emails || emails.skipped) return;
    const panel = emails.panel || [];
    const sentPanel = panel.filter((p) => p.status === "sent").length;
    const parts = [];
    if (emails.candidate === "sent") parts.push("the candidate");
    if (sentPanel) parts.push(`${sentPanel} panel member${sentPanel === 1 ? "" : "s"}`);
    if (parts.length) toast.success(`Interview emails sent to ${parts.join(" and ")}`);
    const problems = [];
    if (emails.candidate === "failed") problems.push("the candidate (sending failed)");
    if (emails.candidate === "no_email") problems.push("the candidate (no email address)");
    panel.filter((p) => p.status === "failed").forEach((p) => problems.push(`${p.name} (sending failed)`));
    panel.filter((p) => p.status === "no_email").forEach((p) => problems.push(`${p.name} (no email address)`));
    if (problems.length) toast.error(`Not emailed: ${problems.join(", ")}`, { duration: 9000 });
  }

  function addInterviewer(created) {
    setData((prev) => ({ ...prev, interviewers: [...prev.interviewers, created] }));
  }

  async function submitRound(payload) {
    const editing = roundDialog?.round;
    const res = await fetch(
      editing ? `/api/admin/interviews/rounds/${editing.id}` : `/api/admin/interviews/${applicationId}/rounds`,
      {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error || "Save failed");
      return false;
    }
    const saved = await res.json().catch(() => ({}));
    toast.success(
      editing
        ? "Interview updated"
        : `${roundTypeMeta(roundDialog.roundType)?.label || `Level ${roundDialog.level}`} scheduled`,
    );
    showEmailSummary(saved.emails);
    load();
    return true;
  }

  async function submitResult(payload) {
    const res = await fetch(`/api/admin/interviews/rounds/${resultRound.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error || "Save failed");
      return false;
    }
    toast.success("Decision saved");
    load();
    return true;
  }

  async function updateRound(round, payload, message) {
    const res = await fetch(`/api/admin/interviews/rounds/${round.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error || "Save failed");
      return false;
    }
    toast.success(message);
    load();
    return true;
  }

  function openHire(editing = false) {
    setHiringTerms(editing ? application.hiringTerms || "" : "");
    setHireDialog({ editing });
  }

  async function hire() {
    setHiring(true);
    const res = await fetch(`/api/admin/interviews/${applicationId}/hire`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hiringTerms }),
    });
    setHiring(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      toast.error(body.error || "Could not hire");
      return;
    }
    toast.success(
      hireDialog?.editing ? "Hiring terms updated" : `${application.fullName} marked as hired`,
    );
    setHireDialog(null);
    load();
  }



  return (
    <Box sx={{ maxWidth: 980, mx: "auto" }}>
      <Button
        component={Link}
        href="/admin/interviews"
        startIcon={<ArrowBackIcon />}
        sx={{ px: 0, mb: 2, textTransform: "none", fontWeight: 600, color: "#6b7280", "&:hover": { bgcolor: "transparent", color: "#111" } }}
      >
        All interviews
      </Button>

      {/* Candidate header */}
      <Paper
        elevation={0}
        sx={{ p: { xs: 2, sm: 2.5 }, mb: 3, borderRadius: 3, border: "1px solid #e8eaed", bgcolor: "#fff" }}
      >
        <Box sx={{ display: "flex", gap: 2, alignItems: { xs: "flex-start", sm: "center" }, flexDirection: { xs: "column", sm: "row" } }}>
          <Box sx={{ display: "flex", gap: 2, alignItems: "center", flex: 1, minWidth: 0 }}>
            <Avatar sx={{ width: 52, height: 52, bgcolor: BRAND.primary, fontWeight: 800 }}>
              {application.fullName?.[0]?.toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                <Typography sx={{ fontWeight: 800, fontSize: "1.25rem", color: "#111" }}>
                  {application.fullName}
                </Typography>
                <StageChip label={stage.label} color={stage.color} bg={stage.bg} />
              </Box>
              <Typography sx={{ color: "#4b5563", fontWeight: 600, fontSize: "0.9rem" }}>
                {application.jobTitle}
              </Typography>
              <Typography sx={{ color: "#6b7280", fontSize: "0.82rem", wordBreak: "break-word" }}>
                {application.email} · {application.phone}
              </Typography>
            </Box>
          </Box>
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            <Button startIcon={<HistoryIcon />} onClick={() => setHistoryOpen(true)} sx={outlineBtn}>
              History
            </Button>
            {application.resumeUrl ? (
              <Button
                startIcon={<DescriptionOutlinedIcon />}
                onClick={() =>
                  setResumeView({
                    url: application.resumeUrl,
                    fileName: application.resumeFileName,
                    fullName: application.fullName,
                    jobTitle: application.jobTitle,
                  })
                }
                sx={outlineBtn}
              >
                Resume
              </Button>
            ) : null}
          </Stack>
        </Box>
      </Paper>

      {/* HR telephonic screening (before Technical Round 1) */}
      <HrScreeningCard
        applicationId={applicationId}
        screening={screening}
        decisionLocked={live.length > 0}
        canReject={canReject}
        onSaved={() => load()}
      />

      {/* Rounds */}
      <Typography sx={{ fontWeight: 800, color: "#111", mb: 1.5 }}>Interview rounds</Typography>

      {rounds.length === 0 ? (
        <Paper
          elevation={0}
          sx={{ p: { xs: 3, sm: 5 }, textAlign: "center", borderRadius: 3, border: "1px dashed rgba(29, 87, 88, 0.3)", bgcolor: "#F5FCFB", mb: 3 }}
        >
          <EventOutlinedIcon sx={{ color: BRAND.primary, fontSize: 32, mb: 1 }} />
          <Typography sx={{ fontWeight: 700, color: "#111", mb: 0.5 }}>No interviews yet</Typography>
          <Typography sx={{ color: "#6b7280", fontSize: "0.9rem", mb: 2.5 }}>
            {closed
              ? "This candidate is no longer in the interview process."
              : screeningShortlisted
                ? "The HR screening is Shortlisted. Schedule Technical Round 1 and assign the interviewers."
                : "Complete the HR telephonic screening above. Technical Round 1 can be scheduled once its decision is Shortlisted."}
          </Typography>
          {canAddLevel ? (
            <Button
              startIcon={<AddIcon />}
              variant="contained"
              disableElevation
              onClick={() => setRoundDialog({ level: nextLevel, roundType: nextType })}
              sx={{ ...brandButtonSx, fontWeight: 700, px: 2.5 }}
            >
              Schedule {nextMeta?.label}
            </Button>
          ) : null}
        </Paper>
      ) : (
        <Box sx={{ position: "relative", mb: 3 }}>
          {rounds.map((round, index) => {
            const meta = roundStatusMeta(round.status);
            const isLatest = latest?.id === round.id;
            const isLast = index === rounds.length - 1;
            const status = interviewStatusOf(round);
            const decision = decisionLabel(round);
            const upcoming = round.status === "scheduled" && !round.completedAt;
            const started = round.scheduledAt && new Date(round.scheduledAt) <= new Date();
            return (
              <Box key={round.id} sx={{ display: "flex", gap: { xs: 1.5, sm: 2 } }}>
                {/* timeline marker */}
                <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
                  <Box
                    sx={{
                      width: 34,
                      height: 34,
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      fontWeight: 800,
                      fontSize: "0.85rem",
                      color: meta.color,
                      bgcolor: meta.bg,
                      border: `2px solid ${meta.border}`,
                    }}
                  >
                    {roundShort(round)}
                  </Box>
                  {!isLast || canAddLevel || canHire ? (
                    <Box sx={{ width: 2, flex: 1, minHeight: 16, bgcolor: "#e5e7eb", my: 0.5 }} />
                  ) : null}
                </Box>

                <Paper
                  elevation={0}
                  sx={{
                    flex: 1,
                    minWidth: 0,
                    mb: 2,
                    p: { xs: 1.75, sm: 2.25 },
                    borderRadius: 2.5,
                    border: "1px solid #e8eaed",
                    borderLeft: `4px solid ${meta.color}`,
                    bgcolor: "#fff",
                  }}
                >
                  <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                      <Typography sx={{ fontWeight: 800, color: "#111" }}>{levelLabel(round)}</Typography>
                      <StageChip label={status.label} color={status.color} bg={status.bg} size="sm" />
                      {decision ? (
                        <StageChip label={decision} color={meta.color} bg={meta.bg} size="sm" />
                      ) : status.key === "completed" ? (
                        <StageChip label="Decision pending" color="#B45309" bg="#FEF3C7" size="sm" />
                      ) : null}
                    </Box>
                    <Stack direction="row" spacing={0.5}>
                      {round.status !== "cancelled" && (!closed || isLatest) ? (
                        <Tooltip title={upcoming ? "Edit or reschedule" : "Edit details"}>
                          <IconButton size="small" onClick={() => setRoundDialog({ level: round.level, round })}>
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      ) : null}
                      {upcoming ? (
                        <Tooltip title="Cancel interview">
                          <IconButton size="small" onClick={() => setCancelRound(round)} sx={{ color: "#dc2626" }}>
                            <EventBusyOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      ) : null}
                    </Stack>
                  </Box>

                  <Stack spacing={0.75} sx={{ mt: 1.25, color: "#4b5563", fontSize: "0.86rem" }}>
                    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                      <PeopleAltOutlinedIcon sx={{ fontSize: 17, mt: "2px", color: "#9ca3af" }} />
                      <Typography sx={{ fontSize: "inherit", fontWeight: 600, color: "#111" }}>
                        {round.interviewerNames.join(", ")}
                      </Typography>
                    </Box>
                    <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                      <EventOutlinedIcon sx={{ fontSize: 17, color: "#9ca3af" }} />
                      <Typography sx={{ fontSize: "inherit" }}>
                        {round.scheduledAt ? formatDateTime(round.scheduledAt) : "Date not set"}
                      </Typography>
                      {round.mode ? (
                        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: "#6b7280", ml: { sm: 1 } }}>
                          <ModeIcon mode={round.mode} />
                          {modeLabel(round.mode)}
                        </Box>
                      ) : null}
                    </Box>
                    {round.mode === "hybrid" && round.meetingLink ? (
                      <Typography sx={{ fontSize: "inherit", pl: 3.1, wordBreak: "break-all" }}>
                        <Box component="span" sx={{ color: "#6b7280" }}>Online: </Box>
                        <a href={round.meetingLink} target="_blank" rel="noopener noreferrer" style={{ color: BRAND.primary, fontWeight: 600 }}>
                          {round.meetingLink}
                        </a>
                      </Typography>
                    ) : null}
                    {round.location ? (
                      <Typography sx={{ fontSize: "inherit", pl: 3.1, wordBreak: "break-all" }}>
                        {round.mode === "hybrid" ? (
                          <Box component="span" sx={{ color: "#6b7280" }}>In person: </Box>
                        ) : null}
                        {/^https?:\/\//.test(round.location) ? (
                          <a href={round.location} target="_blank" rel="noopener noreferrer" style={{ color: BRAND.primary, fontWeight: 600 }}>
                            {round.location}
                          </a>
                        ) : (
                          round.location
                        )}
                      </Typography>
                    ) : null}
                    {round.notes ? (
                      <Typography sx={{ fontSize: "0.82rem", color: "#6b7280", pl: 3.1, whiteSpace: "pre-line" }}>
                        {round.notes}
                      </Typography>
                    ) : null}
                  </Stack>

                  {round.status === "cancelled" ? (
                    <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 1.5, bgcolor: "#FEF2F2", border: "1px solid #FECACA" }}>
                      <Typography sx={{ fontWeight: 800, fontSize: "0.84rem", color: "#B91C1C" }}>
                        Cancelled{round.cancelReason ? `: ${reasonText(CANCEL_REASONS, round.cancelReason)}` : ""}
                      </Typography>
                      {round.cancelRemarks ? (
                        <Typography sx={{ fontSize: "0.84rem", color: "#374151", whiteSpace: "pre-line" }}>{round.cancelRemarks}</Typography>
                      ) : null}
                      <Typography sx={{ fontSize: "0.72rem", color: "#9ca3af", mt: 0.25 }}>
                        {[round.cancelledBy, round.cancelledAt ? new Date(round.cancelledAt).toLocaleString() : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </Typography>
                    </Box>
                  ) : null}

                  {round.reschedules?.length ? (
                    <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 1.5, bgcolor: "#FFFBEB", border: "1px solid #FDE68A" }}>
                      <Typography sx={{ fontWeight: 800, fontSize: "0.8rem", color: "#92400E", mb: 0.5 }}>
                        Rescheduled {round.reschedules.length} time{round.reschedules.length === 1 ? "" : "s"}
                      </Typography>
                      <Stack spacing={0.75}>
                        {round.reschedules.map((r) => (
                          <Box key={r.id}>
                            <Typography sx={{ fontSize: "0.8rem", color: "#374151" }}>
                              {r.fromAt ? formatIST(r.fromAt) : "No date"} → {r.toAt ? formatIST(r.toAt) : "No date"}
                            </Typography>
                            <Typography sx={{ fontSize: "0.74rem", color: "#6b7280" }}>
                              {reasonText(RESCHEDULE_REASONS, r.reason)}
                              {r.remarks ? ` · ${r.remarks}` : ""}
                              {r.changedBy ? ` · by ${r.changedBy}` : ""} · {new Date(r.createdAt).toLocaleDateString()}
                            </Typography>
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  ) : null}

                  <InterviewChecklist
                    apiBase={`/api/admin/interviews/rounds/${round.id}/checklist`}
                    initialItems={round.checklist}
                    isAdmin
                  />

                  <InterviewNotes roundId={round.id} initialNotes={round.interviewNotes} />

                  {round.status !== "cancelled" ? (
                    <PanelFeedbackList feedback={round.panelFeedback || []} interviewerNames={round.interviewerNames || []} />
                  ) : null}

                  {/* Result */}
                  {round.status !== "scheduled" && round.status !== "cancelled" ? (
                    <Box sx={{ mt: 1.75, p: 1.5, borderRadius: 1.5, bgcolor: meta.bg }}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: round.feedback ? 0.75 : 0 }}>
                        <Typography sx={{ fontWeight: 800, color: meta.color, fontSize: "0.85rem" }}>
                          {decision || meta.label}
                        </Typography>
                        {round.rating ? <Rating value={round.rating} readOnly size="small" /> : null}
                        {round.decidedAt ? (
                          <Typography sx={{ fontSize: "0.75rem", color: "#6b7280" }}>
                            · {new Date(round.decidedAt).toLocaleDateString()}
                          </Typography>
                        ) : null}
                      </Box>
                      {round.feedback ? (
                        <Typography sx={{ fontSize: "0.86rem", color: "#374151", whiteSpace: "pre-line" }}>
                          {round.feedback}
                        </Typography>
                      ) : null}
                    </Box>
                  ) : null}

                  {isLatest && application.status !== "selected" ? (
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.75 }}>
                      <Button startIcon={<FactCheckOutlinedIcon />} onClick={() => setResultRound(round)} sx={outlineBtn}>
                        {round.status === "scheduled" ? "Record decision" : "Change decision"}
                      </Button>
                      {upcoming && started ? (
                        <Button
                          startIcon={<TaskAltIcon />}
                          onClick={() => updateRound(round, { markCompleted: true }, "Marked as completed")}
                          sx={{ ...outlineBtn, color: "#374151", borderColor: "#d1d5db" }}
                        >
                          Mark as completed
                        </Button>
                      ) : null}
                    </Stack>
                  ) : null}
                </Paper>
              </Box>
            );
          })}

          {/* Next step */}
          {canAddLevel || canHire ? (
            <Box sx={{ display: "flex", gap: { xs: 1.5, sm: 2 } }}>
              <Box sx={{ width: 34, flexShrink: 0, display: "flex", justifyContent: "center" }}>
                <Box sx={{ width: 34, height: 34, borderRadius: "50%", border: "2px dashed #cbd5e1", display: "grid", placeItems: "center", color: "#94a3b8" }}>
                  <AddIcon sx={{ fontSize: 18 }} />
                </Box>
              </Box>
              <Paper
                elevation={0}
                sx={{ flex: 1, p: { xs: 1.75, sm: 2.25 }, borderRadius: 2.5, border: "1px dashed rgba(29, 87, 88, 0.3)", bgcolor: "#F5FCFB" }}
              >
                <Typography sx={{ fontWeight: 800, color: "#111", mb: 0.5 }}>
                  {canHire
                    ? "Management Round: Selected"
                    : latest
                      ? `${levelLabel(latest)}: Shortlisted. What’s next?`
                      : `Schedule ${nextMeta?.label} again`}
                </Typography>
                <Typography sx={{ color: "#6b7280", fontSize: "0.86rem", mb: 1.75 }}>
                  {canHire
                    ? "Mark the candidate as Selected to prepare the offer."
                    : `Schedule ${nextMeta?.label}${nextType === "tech_2" ? " (always offline, at the office)" : ""}.`}
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                  {canAddLevel ? (
                    <Button
                      startIcon={<AddIcon />}
                      variant="contained"
                      disableElevation
                      onClick={() => setRoundDialog({ level: nextLevel, roundType: nextType })}
                      sx={{ ...brandButtonSx, fontWeight: 700, px: 2.25 }}
                    >
                      Schedule {nextMeta?.label}
                    </Button>
                  ) : null}
                  {canHire ? (
                    <Button
                      startIcon={<EmojiEventsOutlinedIcon />}
                      onClick={() => openHire(false)}
                      disabled={hiring}
                      sx={{ ...outlineBtn, color: "#047857", borderColor: "#6EE7B7", "&:hover": { bgcolor: "#ECFDF5" } }}
                    >
                      {hiring ? "Saving..." : "Mark as selected"}
                    </Button>
                  ) : null}
                </Stack>
              </Paper>
            </Box>
          ) : null}

        </Box>
      )}

      {/* Offer & joining (after the Management Round decision "Selected") */}
      {application.status === "selected" || offer ? (
        <OfferCard
          applicationId={applicationId}
          offer={offer}
          isAdmin={canReject}
          legacyTerms={application.hiringTerms}
          onSaved={() => load()}
        />
      ) : null}

      <ApplicationHistoryDialog
        open={historyOpen}
        applicationId={applicationId}
        title={`${application.fullName} · ${application.jobTitle}`}
        onClose={() => setHistoryOpen(false)}
      />

      <RoundDialog
        open={Boolean(roundDialog)}
        level={roundDialog?.level}
        round={roundDialog?.round}
        roundType={roundDialog?.roundType}
        interviewers={interviewers}
        onInterviewerCreated={addInterviewer}
        onClose={() => setRoundDialog(null)}
        onSubmit={submitRound}
      />
      <ResultDialog
        open={Boolean(resultRound)}
        round={resultRound}
        candidateName={application.fullName}
        onClose={() => setResultRound(null)}
        onSubmit={submitResult}
      />
      <CancelInterviewDialog
        open={Boolean(cancelRound)}
        round={cancelRound}
        candidateName={application.fullName}
        onClose={() => setCancelRound(null)}
        onSubmit={(payload) => updateRound(cancelRound, payload, "Interview cancelled")}
      />
      <Dialog
        open={Boolean(hireDialog)}
        onClose={hiring ? undefined : () => setHireDialog(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, pb: 0.5 }}>
          {hireDialog?.editing ? "Hiring terms" : `Hire ${application.fullName}`}
        </DialogTitle>
        <DialogContent>
          {!hireDialog?.editing ? (
            <Typography sx={{ color: "#6b7280", fontSize: "0.88rem", mb: 2 }}>
              The application will be marked as Selected for {application.jobTitle}.
            </Typography>
          ) : null}
          <TextField
            label="Hiring terms"
            multiline
            minRows={5}
            fullWidth
            autoFocus
            value={hiringTerms}
            onChange={(e) => setHiringTerms(e.target.value)}
            placeholder="e.g. Salary / CTC, joining date, probation period, notice period, other conditions"
            sx={{ mt: hireDialog?.editing ? 1 : 0 }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setHireDialog(null)} disabled={hiring} sx={{ textTransform: "none", fontWeight: 600, color: "#4b5563" }}>
            Cancel
          </Button>
          <Button
            onClick={hire}
            variant="contained"
            disableElevation
            disabled={hiring}
            startIcon={hireDialog?.editing ? null : <EmojiEventsOutlinedIcon />}
            sx={{ ...brandButtonSx, fontWeight: 700, px: 2.5 }}
          >
            {hiring ? "Saving..." : hireDialog?.editing ? "Save terms" : "Hire candidate"}
          </Button>
        </DialogActions>
      </Dialog>
      <ResumePreviewDialog
        open={Boolean(resumeView)}
        resume={resumeView}
        onClose={() => setResumeView(null)}
      />
    </Box>
  );
}
