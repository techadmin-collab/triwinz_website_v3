"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Avatar, Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import EventNoteOutlinedIcon from "@mui/icons-material/EventNoteOutlined";
import HistoryIcon from "@mui/icons-material/History";
import PhoneInTalkOutlinedIcon from "@mui/icons-material/PhoneInTalkOutlined";
import HandshakeOutlinedIcon from "@mui/icons-material/HandshakeOutlined";
import AssignmentIndOutlinedIcon from "@mui/icons-material/AssignmentIndOutlined";
import { toast } from "react-hot-toast";
import ResumePreviewDialog from "../../../components/ResumePreviewDialog";
import { BRAND } from "../../../../../lib/brand";
import { reasonCodeLabel, statusLabel } from "../../../../../lib/applicationStatus";
import { stageLabel } from "../../../../../lib/pipeline";
import { formatIST, modeLabel } from "../../../../../lib/interviews";
import { CALL_STATUSES, CTC_TYPES, decisionMeta, optionLabel } from "../../../../../lib/hrScreening";
import { joiningStatusMeta, offerStatusMeta } from "../../../../../lib/offers";

const TZ = "Asia/Kolkata";
const dayKey = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
const dayLabel = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" });
const timeLabel = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true });
const dateLabel = (iso) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }) : "—";

const KIND_COLORS = {
  received: "#6B7280",
  status: BRAND.primary,
  screening: "#1A9E96",
  interview: "#1D5758",
  reschedule: "#D97706",
  completed: "#6B7280",
  cancel: "#DC2626",
  assessment: "#6366F1",
  note: "#64748B",
  offer: "#059669",
};
const TONE_COLORS = { passed: "#059669", rejected: "#DC2626", on_hold: "#D97706" };
const STATE_COLORS = {
  on_hold: { color: "#B45309", bg: "#FEF3C7" },
  rejected: { color: "#B91C1C", bg: "#FEE2E2" },
  withdrawn: { color: "#4B5563", bg: "#F3F4F6" },
};

function Card({ title, icon: Icon, children, action }) {
  return (
    <Paper elevation={0} sx={{ p: { xs: 1.75, sm: 2.25 }, borderRadius: 3, border: "1px solid rgba(29, 87, 88, 0.1)", bgcolor: "#fff", minWidth: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
        <Box sx={{ width: 32, height: 32, borderRadius: 1.5, display: "grid", placeItems: "center", bgcolor: "#E6F7F6", color: BRAND.primary, flexShrink: 0 }}>
          <Icon sx={{ fontSize: 18 }} />
        </Box>
        <Typography sx={{ fontWeight: 800, color: "#111", flex: 1, minWidth: 0 }}>{title}</Typography>
        {action}
      </Box>
      {children}
    </Paper>
  );
}

function Fact({ label, children }) {
  return (
    <Box sx={{ display: "flex", gap: 1.5, py: 0.6, borderBottom: "1px dashed #eef0f3", "&:last-of-type": { borderBottom: 0 } }}>
      <Typography sx={{ width: 128, flexShrink: 0, fontSize: "0.78rem", color: "#6b7280" }}>{label}</Typography>
      <Box sx={{ flex: 1, minWidth: 0, fontSize: "0.84rem", fontWeight: 600, color: "#111", wordBreak: "break-word" }}>
        {children || "—"}
      </Box>
    </Box>
  );
}

function SmallChip({ label, color, bg }) {
  return <Chip size="small" label={label} sx={{ height: 22, fontSize: "0.7rem", fontWeight: 800, color, bgcolor: bg }} />;
}

function Timeline({ items, current }) {
  const groups = useMemo(() => {
    const map = new Map();
    items.forEach((item) => {
      const key = dayKey(item.at);
      if (!map.has(key)) map.set(key, { key, label: dayLabel(item.at), items: [] });
      map.get(key).items.push(item);
    });
    return [...map.values()];
  }, [items]);

  return (
    <Box>
      {groups.map((group) => (
        <Box key={group.key} sx={{ mb: 1.5 }}>
          <Typography
            sx={{ display: "inline-block", mb: 1, px: 1.25, py: 0.4, borderRadius: 10, bgcolor: "#F3F4F6", fontSize: "0.74rem", fontWeight: 800, color: "#374151" }}
          >
            {group.label}
          </Typography>
          <Box sx={{ position: "relative", pl: { xs: 2.5, sm: 3 } }}>
            <Box sx={{ position: "absolute", left: { xs: 7, sm: 9 }, top: 4, bottom: 4, width: 2, bgcolor: "#e5e7eb" }} />
            {group.items.map((item) => {
              const color = (item.tone && TONE_COLORS[item.tone]) || KIND_COLORS[item.kind] || BRAND.primary;
              return (
                <Box key={item.key} sx={{ position: "relative", pb: 1.75, minWidth: 0 }}>
                  <Box
                    sx={{
                      position: "absolute",
                      left: { xs: -22, sm: -26 },
                      top: 3,
                      width: 14,
                      height: 14,
                      borderRadius: "50%",
                      bgcolor: color,
                      border: "3px solid #fff",
                      boxShadow: `0 0 0 1px ${color}55`,
                    }}
                  />
                  <Box sx={{ display: "flex", gap: 1, alignItems: "baseline", flexWrap: "wrap" }}>
                    <Typography sx={{ fontSize: "0.74rem", fontWeight: 700, color: "#6b7280", minWidth: 64 }}>
                      {item.dateOnly ? "Date" : timeLabel(item.at)}
                    </Typography>
                    <Typography sx={{ fontSize: "0.9rem", fontWeight: 800, color: "#111", flex: 1, minWidth: 0, wordBreak: "break-word" }}>
                      {item.title}
                    </Typography>
                  </Box>
                  {item.lines?.length ? (
                    <Box sx={{ mt: 0.4, ml: { sm: "72px" } }}>
                      {item.lines.map((line, i) => (
                        <Typography key={i} sx={{ fontSize: "0.82rem", color: "#4b5563", whiteSpace: "pre-line", wordBreak: "break-word" }}>
                          {line}
                        </Typography>
                      ))}
                    </Box>
                  ) : null}
                  <Typography sx={{ mt: 0.25, ml: { sm: "72px" }, fontSize: "0.72rem", color: "#9ca3af" }}>by {item.by || "System"}</Typography>
                </Box>
              );
            })}
          </Box>
        </Box>
      ))}

      {/* where the candidate stands now */}
      <Box sx={{ position: "relative", pl: { xs: 2.5, sm: 3 } }}>
        <Box
          sx={{
            position: "absolute",
            left: { xs: 1, sm: 3 },
            top: 2,
            width: 14,
            height: 14,
            borderRadius: "50%",
            bgcolor: "#2BD1C7",
            boxShadow: "0 0 0 4px rgba(43, 209, 199, 0.25)",
          }}
        />
        <Typography sx={{ fontSize: "0.74rem", fontWeight: 800, color: BRAND.primary, letterSpacing: "0.06em", textTransform: "uppercase" }}>
          Today
        </Typography>
        <Typography sx={{ fontSize: "0.9rem", fontWeight: 800, color: "#111" }}>{current}</Typography>
      </Box>
    </Box>
  );
}

/** Full detail of one application: details, screening, rounds, offer and its whole history. */
export default function ApplicationDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [resumeOpen, setResumeOpen] = useState(false);
  const [showCover, setShowCover] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/admin/applications/${id}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Could not load this application");
        toast.error(json.error || "Could not load this application");
        return;
      }
      setData(json);
    })();
  }, [id]);

  const back = (
    <Button
      component={Link}
      href="/admin/applications"
      startIcon={<ArrowBackIcon />}
      sx={{ px: 0, mb: 2, textTransform: "none", fontWeight: 600, color: "#6b7280", "&:hover": { bgcolor: "transparent", color: "#111" } }}
    >
      Applications
    </Button>
  );

  if (error) {
    return (
      <Box>
        {back}
        <Typography sx={{ color: "#b91c1c" }}>{error}</Typography>
      </Box>
    );
  }
  if (!data) {
    return (
      <Box sx={{ py: 10, textAlign: "center" }}>
        <CircularProgress size={28} sx={{ color: BRAND.primary }} />
      </Box>
    );
  }

  const { application: a, stage, state, screening, rounds, offer, timeline, canManageInterviews } = data;
  const stateColor = STATE_COLORS[state];
  const cover = a.coverLetter || "";
  const current = `${stageLabel(stage)}${state !== "active" ? ` · ${stageLabel(state)}` : ""} · CV status: ${statusLabel(a.status)}`;
  const screeningMeta = screening ? decisionMeta(screening.decision) : null;
  const offerMeta = offerStatusMeta(offer?.status);

  return (
    <Box>
      {back}

      {/* Header */}
      <Paper elevation={0} sx={{ p: { xs: 2, sm: 2.5 }, mb: 2.5, borderRadius: 3, border: "1px solid rgba(29, 87, 88, 0.1)", bgcolor: "#fff" }}>
        <Box sx={{ display: "flex", gap: 2, alignItems: { xs: "flex-start", md: "center" }, flexDirection: { xs: "column", md: "row" } }}>
          <Box sx={{ display: "flex", gap: 2, alignItems: "center", flex: 1, minWidth: 0 }}>
            <Avatar sx={{ width: 54, height: 54, bgcolor: BRAND.primary, fontWeight: 800, fontSize: "1.3rem" }}>
              {a.fullName?.[0]?.toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800, fontSize: { xs: "1.2rem", sm: "1.4rem" }, color: "#111", lineHeight: 1.25 }}>{a.fullName}</Typography>
              <Typography sx={{ color: "#4b5563", fontWeight: 600, fontSize: "0.9rem" }}>{a.jobTitle}</Typography>
              <Typography sx={{ color: "#6b7280", fontSize: "0.82rem", wordBreak: "break-word" }}>
                {a.email} · {a.phone}
              </Typography>
              <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mt: 1 }}>
                <SmallChip label={stageLabel(stage)} color={BRAND.primary} bg="#E6F7F6" />
                {stateColor ? <SmallChip label={stageLabel(state)} {...stateColor} /> : null}
                <SmallChip label={`CV: ${statusLabel(a.status)}`} color="#374151" bg="#F3F4F6" />
              </Stack>
            </Box>
          </Box>
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0, flexWrap: "wrap", rowGap: 1 }}>
            {a.resumeUrl ? (
              <Button
                startIcon={<DescriptionOutlinedIcon />}
                onClick={() => setResumeOpen(true)}
                sx={{ textTransform: "none", fontWeight: 700, color: BRAND.primary, border: "1px solid rgba(29, 87, 88, 0.25)", px: 2, "&:hover": { bgcolor: "#E6F7F6" } }}
              >
                Resume
              </Button>
            ) : null}
            {canManageInterviews ? (
              <Button
                component={Link}
                href={`/admin/interviews/${a.id}`}
                startIcon={<EventNoteOutlinedIcon />}
                variant="contained"
                disableElevation
                sx={{ textTransform: "none", fontWeight: 700, color: "#fff", px: 2, backgroundImage: BRAND.gradient }}
              >
                Screening &amp; interviews
              </Button>
            ) : null}
          </Stack>
        </Box>
      </Paper>

      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1.5fr) minmax(0, 1fr)" }, alignItems: "start" }}>
        {/* History */}
        <Card
          title="History"
          icon={HistoryIcon}
          action={<Typography sx={{ fontSize: "0.78rem", color: "#6b7280" }}>{timeline.length} updates</Typography>}
        >
          <Typography sx={{ fontSize: "0.8rem", color: "#6b7280", mb: 2 }}>
            Every update from the day the application was submitted ({dateLabel(a.createdAt)}) to today. Times are in IST.
          </Typography>
          <Timeline items={timeline} current={current} />
        </Card>

        {/* Summary */}
        <Stack spacing={2.5} sx={{ minWidth: 0 }}>
          <Card title="Application" icon={AssignmentIndOutlinedIcon}>
            <Fact label="Applied on">{formatIST(a.createdAt)}</Fact>
            <Fact label="Source">{a.referralSource}</Fact>
            <Fact label="Join & relocate">
              {a.availableToJoinAndRelocate === true ? "Yes" : a.availableToJoinAndRelocate === false ? "No" : null}
            </Fact>
            <Fact label="CV status">
              {statusLabel(a.status)}
              {a.statusReasonCode ? (
                <Typography sx={{ fontSize: "0.78rem", color: "#4b5563" }}>Reason: {reasonCodeLabel(a.statusReasonCode)}</Typography>
              ) : null}
              {a.statusReason ? <Typography sx={{ fontSize: "0.78rem", color: "#4b5563", whiteSpace: "pre-line" }}>{a.statusReason}</Typography> : null}
              {a.statusReasonBy ? (
                <Typography sx={{ fontSize: "0.72rem", color: "#9ca3af" }}>
                  {a.statusReasonBy}
                  {a.statusReasonAt ? `, ${dateLabel(a.statusReasonAt)}` : ""}
                </Typography>
              ) : null}
            </Fact>
            {cover ? (
              <Box sx={{ mt: 1.25 }}>
                <Typography sx={{ fontSize: "0.78rem", color: "#6b7280", mb: 0.5 }}>Cover letter</Typography>
                <Typography sx={{ fontSize: "0.84rem", color: "#374151", whiteSpace: "pre-line", wordBreak: "break-word" }}>
                  {showCover || cover.length <= 300 ? cover : `${cover.slice(0, 300)}…`}
                </Typography>
                {cover.length > 300 ? (
                  <Button size="small" onClick={() => setShowCover((v) => !v)} sx={{ px: 0, textTransform: "none", fontWeight: 700, color: BRAND.primary }}>
                    {showCover ? "Show less" : "Read more"}
                  </Button>
                ) : null}
              </Box>
            ) : null}
          </Card>

          <Card
            title="HR telephonic screening"
            icon={PhoneInTalkOutlinedIcon}
            action={screeningMeta ? <SmallChip label={screeningMeta.label} color={screeningMeta.color} bg={screeningMeta.bg} /> : null}
          >
            {screening ? (
              <>
                <Fact label="Date called">{dateLabel(screening.dateCalled)}</Fact>
                <Fact label="Call status">{optionLabel(CALL_STATUSES, screening.callStatus)}</Fact>
                <Fact label="Current CTC">
                  {screening.currentCtc
                    ? `${screening.currentCtc}${screening.currentCtcType ? ` (${optionLabel(CTC_TYPES, screening.currentCtcType)})` : ""}`
                    : null}
                </Fact>
                <Fact label="Expected CTC">{screening.expectedCtc}</Fact>
                <Fact label="Notice period">{screening.noticePeriod}</Fact>
                <Fact label="Next follow-up">{screening.nextFollowUpDate ? dateLabel(screening.nextFollowUpDate) : null}</Fact>
                <Fact label="Assigned HR">{screening.assignedHr}</Fact>
                {screening.remarks ? <Fact label="Remarks">{screening.remarks}</Fact> : null}
              </>
            ) : (
              <Typography sx={{ fontSize: "0.84rem", color: "#9ca3af" }}>Not done yet.</Typography>
            )}
          </Card>

          <Card title="Interview rounds" icon={EventNoteOutlinedIcon}>
            {rounds.length ? (
              <Stack spacing={1.25}>
                {rounds.map((r) => (
                  <Box key={r.id} sx={{ p: 1.25, borderRadius: 2, border: "1px solid #eef0f3", bgcolor: "#fcfdfd" }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                      <Typography sx={{ fontWeight: 800, fontSize: "0.86rem", color: "#111", flex: 1, minWidth: 0 }}>{r.label}</Typography>
                      <SmallChip label={r.interviewStatus.label} color={r.interviewStatus.color} bg={r.interviewStatus.bg} />
                      {r.decision ? (
                        <SmallChip
                          label={r.decision}
                          color={TONE_COLORS[r.status] || "#047857"}
                          bg={r.status === "rejected" ? "#FEE2E2" : r.status === "on_hold" ? "#FEF3C7" : "#D1FAE5"}
                        />
                      ) : null}
                    </Box>
                    <Typography sx={{ mt: 0.4, fontSize: "0.78rem", color: "#4b5563" }}>
                      {r.scheduledAt ? formatIST(r.scheduledAt) : "Date not set"}
                      {r.mode ? ` · ${modeLabel(r.mode)}` : ""}
                    </Typography>
                    <Typography sx={{ fontSize: "0.76rem", color: "#6b7280" }}>
                      Panel: {r.interviewerNames?.join(", ") || "—"} · {r.assessments} assessment{r.assessments === 1 ? "" : "s"}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            ) : (
              <Typography sx={{ fontSize: "0.84rem", color: "#9ca3af" }}>No interviews yet.</Typography>
            )}
          </Card>

          <Card
            title="Offer & joining"
            icon={HandshakeOutlinedIcon}
            action={offerMeta ? <SmallChip label={offerMeta.label} color={offerMeta.color} bg={offerMeta.bg} /> : null}
          >
            {offer ? (
              <>
                <Fact label="Offered CTC">
                  {offer.offeredCtc
                    ? `${offer.offeredCtc}${offer.ctcType ? ` (${optionLabel(CTC_TYPES, offer.ctcType)})` : ""}`
                    : null}
                </Fact>
                <Fact label="Approved">{offer.approvedBy ? `${offer.approvedBy}, ${dateLabel(offer.approvedAt)}` : null}</Fact>
                <Fact label="Released on">{offer.releaseDate ? dateLabel(offer.releaseDate) : null}</Fact>
                <Fact label="Response">{offer.responseDate ? `${offerMeta?.label}, ${dateLabel(offer.responseDate)}` : null}</Fact>
                <Fact label="Expected joining">{offer.expectedJoiningDate ? dateLabel(offer.expectedJoiningDate) : null}</Fact>
                <Fact label="Joining">
                  {offer.status === "accepted"
                    ? `${joiningStatusMeta(offer.joiningStatus).label}${offer.actualJoiningDate ? `, ${dateLabel(offer.actualJoiningDate)}` : ""}`
                    : null}
                </Fact>
              </>
            ) : (
              <Typography sx={{ fontSize: "0.84rem", color: "#9ca3af" }}>No offer yet.</Typography>
            )}
          </Card>
        </Stack>
      </Box>

      <ResumePreviewDialog
        open={resumeOpen}
        resume={a.resumeUrl ? { url: a.resumeUrl, fileName: a.resumeFileName, fullName: a.fullName, jobTitle: a.jobTitle } : null}
        onClose={() => setResumeOpen(false)}
      />
    </Box>
  );
}
