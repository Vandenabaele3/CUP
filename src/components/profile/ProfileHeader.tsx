// src/components/profile/ProfileHeader.tsx

import React, { useEffect, useMemo, useState } from "react";
import { Youtube, Twitch, Settings } from "lucide-react";
import BannerSelector from "./BannerSelector";

type LeaderItem = {
  rank: number;
  id: number | string;
  name: string;
  avatarUrl: string | null;
  score: number;
};
type LeaderApiResponse = { items: LeaderItem[] };

type Props = {
  currentUserId?: number | string | null;
  currentUserName?: string | null;
};

const ProfileHeader: React.FC<Props> = ({ currentUserId = null, currentUserName = null }) => {
  const [showBannerSelector, setShowBannerSelector] = useState(false);

  const [totalScore, setTotalScore] = useState<number | undefined>(undefined);
  const [seasonScore, setSeasonScore] = useState<number | undefined>(undefined);
  const [seasonPosition, setSeasonPosition] = useState<number | string | undefined>(undefined);
  const [seasonTie, setSeasonTie] = useState<boolean>(false);
  const [cupsWon, setCupsWon] = useState<number | undefined>(undefined);

  const [error, setError] = useState<string | null>(null);
  const [scoreMode, setScoreMode] = useState<"total" | "season">("total");

  const apiPrefix = String(import.meta.env.VITE_API_PREFIX ?? "/api");
  const envUserIdRaw = import.meta.env.VITE_DEV_USER_ID;
  const envUserId =
    envUserIdRaw !== undefined && envUserIdRaw !== null && String(envUserIdRaw).trim() !== ""
      ? String(envUserIdRaw).trim()
      : null;

  const effectiveUserId =
    currentUserId != null ? String(currentUserId) : envUserId != null ? envUserId : null;
  const normName =
    typeof currentUserName === "string" ? currentUserName.trim().toLowerCase() : null;

  const matchMe = (items: LeaderItem[]) =>
    items.find((p) =>
      effectiveUserId != null
        ? String(p.id) === String(effectiveUserId)
        : normName
        ? p.name.trim().toLowerCase() === normName
        : false
    );

  useEffect(() => {
    if (effectiveUserId == null && !normName) {
      setError("Geen identificatie voor huidige gebruiker (id of naam vereist).");
    }
  }, [effectiveUserId, normName]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (error) return;

      const [resTotal, resSeason, resTitles] = await Promise.all([
        fetch(`${apiPrefix}/leaderboard`, { credentials: "include" }),
        fetch(`${apiPrefix}/leaderboard?scope=season`, { credentials: "include" }),
        fetch(`${apiPrefix}/leaderboard?scope=titles`, { credentials: "include" }),
      ]);

      if (!resTotal.ok) {
        setError(`HTTP ${resTotal.status} bij laden totaal`);
        return;
      }
      if (!resSeason.ok) {
        setError(`HTTP ${resSeason.status} bij laden seizoen`);
        return;
      }
      if (!resTitles.ok) {
        setError(`HTTP ${resTitles.status} bij laden titels`);
        return;
      }

      const [dataTotal, dataSeason, dataTitles]: [
        LeaderApiResponse,
        LeaderApiResponse,
        LeaderApiResponse
      ] = await Promise.all([resTotal.json(), resSeason.json(), resTitles.json()]);

      const meTotal = matchMe(Array.isArray(dataTotal?.items) ? dataTotal.items : []);
      if (!meTotal) {
        setError("Gebruiker niet gevonden in totaal leaderboard.");
        return;
      }
      if (active) setTotalScore(meTotal.score);

      const seasonItems = Array.isArray(dataSeason?.items) ? dataSeason.items : [];

      if (seasonItems.length === 0) {
        if (active) {
          setSeasonScore(0);
          setSeasonPosition("-");
          setSeasonTie(false);
        }
      } else {
        const meSeason = matchMe(seasonItems);
        if (meSeason && active) {
          const sameScoreRanks = seasonItems
            .filter((x) => x.score === meSeason.score)
            .map((x) => x.rank);
          const bestRank = sameScoreRanks.length ? Math.min(...sameScoreRanks) : meSeason.rank;
          setSeasonScore(meSeason.score);
          setSeasonPosition(bestRank);
          setSeasonTie(sameScoreRanks.length > 1);
        } else if (active) {
          // Andere spelers hebben al seizoensgames, deze user nog niet
          setSeasonScore(0);
          setSeasonPosition("-");
          setSeasonTie(false);
        }
      }

      const titlesItems = Array.isArray(dataTitles?.items) ? dataTitles.items : [];
      const meTitles = matchMe(titlesItems);
      if (active) setCupsWon(meTitles ? meTitles.score : undefined);
    })().catch((e: any) => {
      if (active) setError(e?.message ?? "Kon gegevens niet laden.");
    });
    return () => {
      active = false;
    };
  }, [apiPrefix, effectiveUserId, normName, error]);

  const availableBanners = useMemo(
    () => [
      { file: "blue2.png", label: "Ocean Blue" },
      { file: "green2.png", label: "Emerald" },
      { file: "Purple.png", label: "Royal Purple" },
      { file: "Blue3.png", label: "Dark blue" },
      { file: "DarkGray.png", label: "Black & White" },
      { file: "Orange2.png", label: "Evening Glow" },
      { file: "Red.png", label: "Intense Red" },
      { file: "Yellow2.png", label: "Yellow" },
    ],
    []
  );

  const handleBannerSelect = (banner: string) => {
    localStorage.setItem("selectedBanner", banner);
    window.location.reload();
  };

  const scoreToShow = scoreMode === "total" ? totalScore : seasonScore;
  const scoreLabel = scoreMode === "total" ? "My Current score" : "My Current score (season)";

  return (
    <div>
      <div
        className="w-full rounded-2xl shadow-md backdrop-blur-md px-6 py-3 flex items-center justify-between"
        style={{ backgroundColor: "rgba(255, 255, 255, 0.1)", color: "#fff" }}
      >
        <div className="flex items-center space-x-6 text-sm">
          <button
            type="button"
            onClick={() => setScoreMode((m) => (m === "total" ? "season" : "total"))}
            className="text-center hover:opacity-90 focus:outline-none"
            title={scoreMode === "total" ? "Toon seizoensscore" : "Toon totaalscore"}
          >
            <div className="text-gray-300">{scoreLabel}</div>
            <div className="text-lg font-bold tabular-nums">
              {scoreToShow !== undefined ? scoreToShow : ""}
            </div>
          </button>

          <div className="w-px h-8 bg-gray-300 opacity-30" />

          <div className="text-center">
            <div className="text-gray-300">Current position</div>
            <div className="text-lg font-bold tabular-nums">
              {seasonPosition !== undefined ? (
                typeof seasonPosition === "number" ? (
                  <>
                    {seasonPosition}
                    {seasonTie ? "*" : ""}
                  </>
                ) : (
                  seasonPosition
                )
              ) : (
                ""
              )}
            </div>
          </div>

          <div className="w-px h-8 bg-gray-300 opacity-30" />

          <div className="text-center">
            <div className="text-gray-300">CUPs won</div>
            <div className="text-lg font-bold tabular-nums">
              {cupsWon !== undefined ? cupsWon : ""}
            </div>
          </div>

          {error && <div className="ml-4 text-xs text-red-300">{error}</div>}
        </div>

        <div className="flex items-center space-x-4">
          <a href="https://twitch.tv/yourchannel" target="_blank" rel="noopener noreferrer">
            <Twitch className="w-6 h-6 text-white hover:text-purple-400 transition" />
          </a>

          <div className="w-px h-6 bg-gray-300 opacity-30" />

          <a href="https://youtube.com/yourchannel" target="_blank" rel="noopener noreferrer">
            <Youtube className="w-6 h-6 text-white hover:text-red-500 transition" />
          </a>

          <div className="w-px h-6 bg-gray-300 opacity-30" />

          <button onClick={() => setShowBannerSelector((prev) => !prev)} title="Kies banner">
            <Settings className="w-6 h-6 text-white hover:text-sky-400 transition" />
          </button>
        </div>
      </div>

      {showBannerSelector && (
        <div className="mt-4 w-full">
          <BannerSelector banners={availableBanners} onSelect={handleBannerSelect} />
        </div>
      )}
    </div>
  );
};

export default ProfileHeader;
