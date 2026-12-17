"use client";

import { Box, Paper, Typography } from "@mui/material";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import FindInPageOutlinedIcon from "@mui/icons-material/FindInPageOutlined";
import PhoneInTalkOutlinedIcon from "@mui/icons-material/PhoneInTalkOutlined";
import CodeOutlinedIcon from "@mui/icons-material/CodeOutlined";
import ApartmentOutlinedIcon from "@mui/icons-material/ApartmentOutlined";
import BusinessCenterOutlinedIcon from "@mui/icons-material/BusinessCenterOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import HandshakeOutlinedIcon from "@mui/icons-material/HandshakeOutlined";
import HowToRegOutlinedIcon from "@mui/icons-material/HowToRegOutlined";
import PauseCircleOutlineIcon from "@mui/icons-material/PauseCircleOutline";
import HighlightOffIcon from "@mui/icons-material/HighlightOff";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import { BRAND } from "../../../lib/brand";

// The pipeline in three phases, each with its own accent (same card style as the dashboard)
const PHASES = [
  {
    key: "screening",
    title: "Screening",
    accent: "#1A9E96",
    soft: "#E6FAF8",
    stages: [
      { key: "cv_received", label: "CV received", icon: InboxOutlinedIcon },
      { key: "cv_review", label: "CV review", icon: FindInPageOutlinedIcon },
      { key: "hr_screening", label: "HR screening", icon: PhoneInTalkOutlinedIcon },
    ],
  },
  {
    key: "interviews",
    title: "Interviews",
    accent: "#1D5758",
    soft: "#E6F7F6",
    stages: [
      { key: "tech_1", label: "Tech round 1", icon: CodeOutlinedIcon },
      { key: "tech_2", label: "Tech round 2", hint: "Offline", icon: ApartmentOutlinedIcon },
      { key: "management", label: "Management", icon: BusinessCenterOutlinedIcon },
    ],
  },
  {
    key: "hiring",
    title: "Hiring",
    accent: "#059669",
    soft: "#ECFDF5",
    stages: [
      { key: "selected", label: "Selected", icon: EmojiEventsOutlinedIcon },
      { key: "offer", label: "Offer", icon: HandshakeOutlinedIcon },
      { key: "joining", label: "Joining", icon: HowToRegOutlinedIcon },
    ],
  },
];

const OUTCOMES = [
  { key: "on_hold", label: "On hold", icon: PauseCircleOutlineIcon, accent: "#D97706", soft: "#FFFBEB" },
  { key: "rejected", label: "Rejected", icon: HighlightOffIcon, accent: "#DC2626", soft: "#FEF2F2" },
  { key: "withdrawn", label: "Withdrawn", icon: ExitToAppIcon, accent: "#6B7280", soft: "#F3F4F6" },
];

const pct = (value, total) => (total > 0 ? Math.round((value / total) * 100) : 0);

function StageCard({ label, hint, count, share, icon: Icon, accent, soft, active, muted, compact, tile, onClick }) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      aria-pressed={active}
      sx={{
        all: "unset",
        boxSizing: "border-box",
        cursor: "pointer",
        position: "relative",
        overflow: "hidden",
        isolation: "isolate",
        width: "100%",
        minWidth: 0,
        height: "100%",
        p: tile ? { xs: 1.25, sm: 1.5, md: 1, xl: 1.5 } : compact ? { xs: 1.5, sm: 1.75 } : { xs: 1.5, sm: 2 },
        borderRadius: { xs: 2.5, sm: 3 },
        display: "flex",
        flexDirection: "column",
        color: active ? "#fff" : "#111",
        opacity: muted && !active ? 0.6 : 1,
        transition: "transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease",
        ...(active
          ? {
              background: `linear-gradient(135deg, #164546 0%, ${accent} 100%)`,
              boxShadow: "0 14px 32px rgba(29, 87, 88, 0.28)",
              border: "1px solid transparent",
            }
          : {
              bgcolor: "#fff",
              border: "1px solid #eef0f3",
              backgroundImage: `radial-gradient(circle at 100% 0%, ${soft} 0%, rgba(255,255,255,0) 60%)`,
              boxShadow: "0 1px 2px rgba(15, 17, 21, 0.04)",
            }),
        "&:hover": {
          transform: "translateY(-3px)",
          boxShadow: active ? "0 20px 40px rgba(29, 87, 88, 0.35)" : "0 14px 30px rgba(15, 17, 21, 0.08)",
          ...(active ? {} : { borderColor: accent }),
        },
        "&:focus-visible": { outline: `2px solid ${accent}`, outlineOffset: 2 },
      }}
    >
      {/* Large faded icon in the corner */}
      <Icon
        sx={{
          position: "absolute",
          right: -14,
          bottom: -14,
          fontSize: tile ? 64 : 86,
          zIndex: -1,
          color: active ? "rgba(255,255,255,0.1)" : accent,
          opacity: active ? 1 : 0.07,
        }}
      />

      {tile ? (
        <>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 0.75, mb: 1 }}>
            <Box
              sx={{
                width: 28,
                height: 28,
                borderRadius: 1.5,
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
                ...(active
                  ? { bgcolor: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.25)", color: "#fff" }
                  : { bgcolor: accent, color: "#fff", boxShadow: `0 6px 14px ${accent}40` }),
              }}
            >
              <Icon sx={{ fontSize: 15 }} />
            </Box>
            <Typography
              sx={{
                fontSize: { xs: "1.45rem", sm: "1.65rem" },
                fontWeight: 800,
                lineHeight: 1,
                letterSpacing: "-0.02em",
                color: active ? "#fff" : "#111",
              }}
            >
              {count}
            </Typography>
          </Box>
          <Typography
            sx={{
              fontSize: { xs: "0.78rem", md: "0.72rem", xl: "0.78rem" },
              fontWeight: 700,
              lineHeight: 1.25,
              color: active ? "#fff" : "#111827",
            }}
          >
            {label}
          </Typography>
          <Typography sx={{ mt: 0.25, fontSize: "0.7rem", fontWeight: 500, color: active ? "rgba(255,255,255,0.78)" : "#6b7280" }}>
            {hint || `${share}%`}
          </Typography>
        </>
      ) : (
      <>
      <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 1, mb: 1.25 }}>
        <Typography
          sx={{
            minWidth: 0,
            lineHeight: 1.35,
            fontSize: { xs: "0.64rem", sm: "0.7rem" },
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: active ? "rgba(255,255,255,0.85)" : "#6b7280",
          }}
        >
          {label}
        </Typography>
        <Box
          sx={{
            width: 30,
            height: 30,
            borderRadius: 1.75,
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
            ...(active
              ? { bgcolor: "rgba(255,255,255,0.16)", border: "1px solid rgba(255,255,255,0.25)", color: "#fff" }
              : { bgcolor: accent, color: "#fff", boxShadow: `0 6px 14px ${accent}40` }),
          }}
        >
          <Icon sx={{ fontSize: 16 }} />
        </Box>
      </Box>

      <Typography
        sx={{
          fontSize: { xs: "1.6rem", sm: "1.9rem" },
          fontWeight: 800,
          lineHeight: 1,
          letterSpacing: "-0.02em",
          color: active ? "#fff" : "#111",
        }}
      >
        {count}
      </Typography>
      <Typography
        sx={{
          mt: 0.5,
          fontSize: "0.72rem",
          fontWeight: 500,
          color: active ? "rgba(255,255,255,0.78)" : "#6b7280",
        }}
      >
        {hint || `${share}% of candidates`}
      </Typography>
      </>
      )}

      <Box
        sx={{
          mt: "auto",
          pt: 1.25,
        }}
      >
        <Box sx={{ height: 5, borderRadius: 999, overflow: "hidden", bgcolor: active ? "rgba(255,255,255,0.2)" : "#eef0f3" }}>
          <Box sx={{ width: `${Math.min(share, 100)}%`, height: "100%", bgcolor: active ? "#2BD1C7" : accent }} />
        </Box>
      </Box>
    </Box>
  );
}

/**
 * Recruitment pipeline (HR requirements, section 2), in the dashboard card style.
 * counts: { all, <stage>, on_hold, rejected, withdrawn }
 * value: "" (all) or a stage / state key; clicking the selected card again clears it.
 */
export default function PipelineStrip({ counts = {}, value = "", onChange }) {
  const pick = (key) => onChange(value === key ? "" : key);
  const total = counts.all || 0;

  return (
    <Paper
      elevation={0}
      sx={{ p: { xs: 1.75, sm: 2.5 }, mb: 2, borderRadius: 3, border: "1px solid rgba(29, 87, 88, 0.1)", bgcolor: "#fff" }}
    >
      {/* Phases */}
      <Box sx={{ display: "grid", gap: { xs: 2, lg: 2.5 }, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" } }}>
        {PHASES.map((phase) => {
          return (
            <Box key={phase.key} sx={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
              <Box sx={{ display: "grid", gap: { xs: 1, sm: 1 }, gridTemplateColumns: "repeat(3, minmax(0, 1fr))", flex: 1 }}>
                {phase.stages.map((stage) => (
                  <StageCard
                    key={stage.key}
                    label={stage.label}
                    hint={stage.hint}
                    icon={stage.icon}
                    count={counts[stage.key] || 0}
                    share={pct(counts[stage.key] || 0, total)}
                    accent={phase.accent}
                    soft={phase.soft}
                    muted={stage.soon}
                    tile
                    active={value === stage.key}
                    onClick={() => pick(stage.key)}
                  />
                ))}
              </Box>
            </Box>
          );
        })}
      </Box>

      {/* Totals and outcomes */}
      <Box
        sx={{
          mt: 2.25,
          pt: 2.25,
          borderTop: "1px dashed #e5e7eb",
          display: "grid",
          gap: { xs: 1, sm: 1.25 },
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
        }}
      >
        <StageCard
          label="All candidates"
          hint={`${total - (counts.on_hold || 0) - (counts.rejected || 0) - (counts.withdrawn || 0)} active in the pipeline`}
          icon={GroupsOutlinedIcon}
          count={total}
          share={100}
          accent={BRAND.primary}
          soft="#E6F7F6"
          compact
          active={value === ""}
          onClick={() => onChange("")}
        />
        {OUTCOMES.map((o) => (
          <StageCard
            key={o.key}
            label={o.label}
            icon={o.icon}
            count={counts[o.key] || 0}
            share={pct(counts[o.key] || 0, total)}
            accent={o.accent}
            soft={o.soft}
            compact
            active={value === o.key}
            onClick={() => pick(o.key)}
          />
        ))}
      </Box>
    </Paper>
  );
}
