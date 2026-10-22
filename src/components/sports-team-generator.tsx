"use client";

import { useState, useTransition, useEffect } from "react";
import {
  Users,
  Shuffle,
  Share2,
  Check,
  RotateCcw,
  Plus,
  Trash2,
  ShieldAlert,
  Loader2,
  ChevronDown,
  Sparkles,
  ArrowRightLeft,
  Calendar,
  MapPin,
  DollarSign,
  Copy,
} from "lucide-react";

export interface SportPlayer {
  id: string;
  name: string;
  gender?: string;
  age?: number;
  isPaying?: boolean;
  familyName?: string;
  paymentStatus?: string;
  isGuest?: boolean;
}

export interface SportTeam {
  id: string;
  name: string;
  color: string;
  members: SportPlayer[];
}

export interface TeamsData {
  playersPerTeam: number;
  drawnAt?: string;
  teams: SportTeam[];
}

interface SportsTeamGeneratorProps {
  eventId: string;
  eventTitle: string;
  eventDate?: string;
  eventLocation?: string | null;
  costPerQuota?: number;
  pixKey?: string | null;
  pixReceiverName?: string | null;
  canEdit: boolean;
  initialPlayers: SportPlayer[];
  initialTeamsData?: TeamsData | null;
  onTeamsSaved?: (data: TeamsData) => void;
}

const TEAM_THEMES = [
  { name: "Azul", badge: "Colete Azul", hex: "#2563eb", bg: "bg-blue-50 dark:bg-blue-950/40", border: "border-blue-200 dark:border-blue-800", text: "text-blue-700 dark:text-blue-300", dot: "bg-blue-500", emoji: "🔵" },
  { name: "Vermelho", badge: "Colete Vermelho", hex: "#dc2626", bg: "bg-rose-50 dark:bg-rose-950/40", border: "border-rose-200 dark:border-rose-800", text: "text-rose-700 dark:text-rose-300", dot: "bg-rose-500", emoji: "🔴" },
  { name: "Verde", badge: "Colete Verde", hex: "#16a34a", bg: "bg-emerald-50 dark:bg-emerald-950/40", border: "border-emerald-200 dark:border-emerald-800", text: "text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-500", emoji: "🟢" },
  { name: "Amarelo", badge: "Colete Amarelo", hex: "#d97706", bg: "bg-amber-50 dark:bg-amber-950/40", border: "border-amber-200 dark:border-amber-800", text: "text-amber-700 dark:text-amber-300", dot: "bg-amber-500", emoji: "🟡" },
  { name: "Branco", badge: "Colete Branco", hex: "#64748b", bg: "bg-slate-100 dark:bg-slate-800/60", border: "border-slate-300 dark:border-slate-700", text: "text-slate-700 dark:text-slate-200", dot: "bg-slate-400", emoji: "⚪" },
  { name: "Preto", badge: "Colete Preto", hex: "#1e293b", bg: "bg-slate-900/10 dark:bg-black/40", border: "border-slate-400 dark:border-slate-600", text: "text-slate-900 dark:text-slate-100", dot: "bg-slate-900 dark:bg-white", emoji: "⚫" },
  { name: "Laranja", badge: "Colete Laranja", hex: "#ea580c", bg: "bg-orange-50 dark:bg-orange-950/40", border: "border-orange-200 dark:border-orange-800", text: "text-orange-700 dark:text-orange-300", dot: "bg-orange-500", emoji: "🟠" },
  { name: "Roxo", badge: "Colete Roxo", hex: "#9333ea", bg: "bg-purple-50 dark:bg-purple-950/40", border: "border-purple-200 dark:border-purple-800", text: "text-purple-700 dark:text-purple-300", dot: "bg-purple-500", emoji: "🟣" },
];

function getAlphabetLetter(index: number): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (index < letters.length) return letters[index];
  return `${letters[index % letters.length]}${Math.floor(index / letters.length) + 1}`;
}

export function SportsTeamGenerator({
  eventId,
  eventTitle,
  eventDate,
  eventLocation,
  costPerQuota,
  pixKey,
  pixReceiverName,
  canEdit,
  initialPlayers,
  initialTeamsData,
  onTeamsSaved,
}: SportsTeamGeneratorProps) {
  // Lista de jogadores disponíveis (inclui convidados avulsos adicionados)
  const [players, setPlayers] = useState<SportPlayer[]>(initialPlayers);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<Set<string>>(
    () => new Set(initialPlayers.map((p) => p.id))
  );

  // Sincroniza se a lista de participantes mudar
  useEffect(() => {
    setPlayers((prev) => {
      const guestList = prev.filter((p) => p.isGuest);
      const combined = [...initialPlayers, ...guestList];
      return combined;
    });
    setSelectedPlayerIds((prev) => {
      const next = new Set(prev);
      initialPlayers.forEach((p) => next.add(p.id));
      return next;
    });
  }, [initialPlayers]);

  // Quantidade de jogadores por time (padrão 5)
  const [playersPerTeam, setPlayersPerTeam] = useState<number>(() => {
    return initialTeamsData?.playersPerTeam || 5;
  });

  // Times sorteados
  const [teams, setTeams] = useState<SportTeam[]>(() => {
    return initialTeamsData?.teams || [];
  });

  // Data do sorteio salvo
  const [drawnAt, setDrawnAt] = useState<string | null>(
    initialTeamsData?.drawnAt || null
  );

  // Estados de feedback & loading
  const [isSorting, setIsSorting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [copiedRaw, setCopiedRaw] = useState(false);

  // Estado para adicionar convidado avulso
  const [showAddGuest, setShowAddGuest] = useState(false);
  const [guestName, setGuestName] = useState("");

  // Jogadores ativos selecionados
  const activePlayers = players.filter((p) => selectedPlayerIds.has(p.id));
  const activeCount = activePlayers.length;

  // Cálculo de times previstos
  const estimatedTeamsCount =
    playersPerTeam > 0 && activeCount > 0
      ? Math.ceil(activeCount / playersPerTeam)
      : 0;

  // Alternar seleção de um jogador
  const togglePlayerSelection = (id: string) => {
    setSelectedPlayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelectedPlayerIds(new Set(players.map((p) => p.id)));
  };

  const deselectAll = () => {
    setSelectedPlayerIds(new Set());
  };

  // Adicionar convidado avulso
  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guestName.trim();
    if (!clean) return;

    const guestId = `guest_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newGuest: SportPlayer = {
      id: guestId,
      name: `${clean} (Convidado)`,
      isGuest: true,
      isPaying: true,
      paymentStatus: "PENDING",
    };

    setPlayers((prev) => [...prev, newGuest]);
    setSelectedPlayerIds((prev) => new Set(prev).add(guestId));
    setGuestName("");
    setShowAddGuest(false);
  };

  // Remover convidado avulso
  const handleRemoveGuest = (id: string) => {
    setPlayers((prev) => prev.filter((p) => p.id !== id));
    setSelectedPlayerIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    // Remove também dos times se já tiver sido sorteado
    setTeams((prev) =>
      prev.map((t) => ({
        ...t,
        members: t.members.filter((m) => m.id !== id),
      }))
    );
  };

  // Função principal de sorteio aleatório (Fisher-Yates)
  const handleSortTeams = async () => {
    if (isSorting) return;
    if (activeCount < 2) {
      alert("Selecione pelo menos 2 participantes para realizar o sorteio dos times.");
      return;
    }
    if (playersPerTeam < 2) {
      alert("A quantidade mínima é de 2 jogadores por time.");
      return;
    }

    setIsSorting(true);

    try {
      // Simula uma leve animação de embaralhamento tátil para feedback imediato
      await new Promise((resolve) => setTimeout(resolve, 350));

      // Fisher-Yates Shuffle nos jogadores ativos
      const pool = [...activePlayers];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }

      // Divide em times de acordo com `playersPerTeam`
      const newTeams: SportTeam[] = [];
      const totalTeams = Math.ceil(pool.length / playersPerTeam);

      for (let i = 0; i < totalTeams; i++) {
        const start = i * playersPerTeam;
        const end = start + playersPerTeam;
        const slice = pool.slice(start, end);
        const letter = getAlphabetLetter(i);
        const theme = TEAM_THEMES[i % TEAM_THEMES.length];

        newTeams.push({
          id: `team_${letter.toLowerCase()}_${Date.now()}`,
          name: `Time ${letter}`,
          color: theme.name,
          members: slice,
        });
      }

      setTeams(newTeams);
      setDrawnAt(new Date().toISOString());

      // Auto-salva silenciosamente no backend se tiver permissão de edição
      if (canEdit) {
        try {
          await fetch(`/api/eventos/${eventId}/teams`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              playersPerTeam,
              teams: newTeams,
              drawnAt: new Date().toISOString(),
            }),
          });
          if (onTeamsSaved) {
            onTeamsSaved({
              playersPerTeam,
              teams: newTeams,
              drawnAt: new Date().toISOString(),
            });
          }
        } catch (err) {
          console.warn("Falha ao persistir times automaticamente:", err);
        }
      }
    } finally {
      setIsSorting(false);
    }
  };

  // Salvar times explicitamente
  const handleSaveTeams = async () => {
    if (isSaving || !canEdit || teams.length === 0) return;
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      const payload: TeamsData = {
        playersPerTeam,
        teams,
        drawnAt: drawnAt || new Date().toISOString(),
      };

      const res = await fetch(`/api/eventos/${eventId}/teams`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSaveSuccess(true);
        if (onTeamsSaved) onTeamsSaved(payload);
        setTimeout(() => setSaveSuccess(false), 2500);
      } else {
        const err = await res.json();
        alert(err.error || "Erro ao salvar divisão de times.");
      }
    } catch {
      alert("Falha de comunicação com o servidor.");
    } finally {
      setIsSaving(false);
    }
  };

  // Limpar sorteio
  const handleClearTeams = async () => {
    if (isClearing) return;
    if (!confirm("Deseja realmente limpar a divisão dos times?")) return;

    setIsClearing(true);
    try {
      if (canEdit) {
        await fetch(`/api/eventos/${eventId}/teams`, {
          method: "DELETE",
        });
      }
      setTeams([]);
      setDrawnAt(null);
    } catch {
      alert("Erro ao limpar divisão de times.");
    } finally {
      setIsClearing(false);
    }
  };

  // Mover jogador manualmente para outro time (caso precisem balancear)
  const handleMovePlayer = (playerId: string, targetTeamId: string) => {
    setTeams((prevTeams) => {
      let movedPlayer: SportPlayer | null = null;

      // 1. Remove do time de origem
      const teamsWithoutPlayer = prevTeams.map((t) => {
        const found = t.members.find((m) => m.id === playerId);
        if (found) movedPlayer = found;
        return {
          ...t,
          members: t.members.filter((m) => m.id !== playerId),
        };
      });

      if (!movedPlayer) return prevTeams;

      // 2. Adiciona ao time de destino
      return teamsWithoutPlayer.map((t) => {
        if (t.id === targetTeamId) {
          return {
            ...t,
            members: [...t.members, movedPlayer!],
          };
        }
        return t;
      });
    });
  };

  // Gera texto formatado para o WhatsApp
  const generateWhatsAppText = () => {
    let msg = `⚽ *ESCALAÇÃO DO JOGO - ${eventTitle.toUpperCase()}*\n`;
    if (eventDate) msg += `📅 *Data:* ${eventDate}\n`;
    if (eventLocation) msg += `📍 *Local:* ${eventLocation}\n`;
    msg += `👥 *Total:* ${activeCount} confirmados em ${teams.length} times\n`;
    msg += `━━━━━━━━━━━━━━━━━━━━━\n\n`;

    teams.forEach((t, idx) => {
      const theme = TEAM_THEMES[idx % TEAM_THEMES.length];
      msg += `${theme.emoji} *${t.name.toUpperCase()}* (${t.members.length} jogadores)\n`;
      if (t.members.length === 0) {
        msg += `   _(Nenhum jogador)_\n`;
      } else {
        t.members.forEach((m, mIdx) => {
          msg += `   ${mIdx + 1}. ${m.name}\n`;
        });
      }
      msg += `\n`;
    });

    if (costPerQuota && costPerQuota > 0) {
      msg += `━━━━━━━━━━━━━━━━━━━━━\n`;
      msg += `💰 *Cota do jogo:* R$ ${costPerQuota.toFixed(2)} por jogador\n`;
      if (pixKey) {
        msg += `🔑 *Chave Pix:* ${pixKey}${pixReceiverName ? ` (${pixReceiverName})` : ""}\n`;
      }
    }

    msg += `\nOrganizado via *Organiza.AI* 🚀`;
    return msg;
  };

  // Copiar para WhatsApp
  const handleCopyWhatsApp = async () => {
    const text = generateWhatsAppText();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2500);
    } catch {
      alert("Não foi possível copiar automaticamente para a área de transferência.");
    }
  };

  // Compartilhar diretamente no WhatsApp
  const handleOpenWhatsApp = () => {
    const text = encodeURIComponent(generateWhatsAppText());
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
  };

  return (
    <div className="space-y-6">
      {/* ========================================================
          CABEÇALHO & APRESENTAÇÃO
          ======================================================== */}
      <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20 shrink-0">
              <Shuffle className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  Sorteador de Times
                </h2>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                  Aleatório & Rápido
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Divida os jogadores confirmados sem demora e elimine a dor de escolher times na "bilinha".
              </p>
            </div>
          </div>

          {teams.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap self-stretch sm:self-auto">
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
              >
                {copiedWhatsApp ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Copiado p/ WhatsApp!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>Copiar Escalação</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenWhatsApp}
                className="inline-flex items-center justify-center p-2.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 transition-all cursor-pointer"
                title="Abrir no WhatsApp"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* ========================================================
            CONFIGURAÇÃO DO SORTEIO (QUANTOS JOGADORES POR TIME)
            ======================================================== */}
        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          {/* Pergunta: Quantos Jogadores tem Cada Time */}
          <div className="md:col-span-7 space-y-2">
            <label className="block text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
              Quantos Jogadores tem Cada Time? *
            </label>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              Escolha a quantidade por equipe para o sistema calcular e dividir automaticamente.
            </p>

            <div className="flex items-center gap-3 pt-1 flex-wrap">
              {/* Seletor numérico */}
              <div className="inline-flex items-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-1">
                <button
                  type="button"
                  onClick={() => setPlayersPerTeam((p) => Math.max(2, p - 1))}
                  className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer text-base"
                >
                  -
                </button>
                <input
                  type="number"
                  min={2}
                  max={activeCount || 50}
                  value={playersPerTeam}
                  onChange={(e) => setPlayersPerTeam(Math.max(2, parseInt(e.target.value) || 2))}
                  className="w-14 text-center font-black text-base sm:text-lg bg-transparent text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setPlayersPerTeam((p) => p + 1)}
                  className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer text-base"
                >
                  +
                </button>
              </div>

              {/* Botões de atalho rápido */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { count: 5, label: "5 (Society / Futsal)" },
                  { count: 6, label: "6 (Vôlei / Fut)" },
                  { count: 7, label: "7 (Society)" },
                  { count: 11, label: "11 (Campo)" },
                ].map((preset) => (
                  <button
                    key={preset.count}
                    type="button"
                    onClick={() => setPlayersPerTeam(preset.count)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      playersPerTeam === preset.count
                        ? "bg-emerald-600 text-white shadow-sm font-bold"
                        : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Resumo & Botão de Sorteio */}
          <div className="md:col-span-5 flex flex-col justify-end gap-2.5">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 dark:text-white">{activeCount}</span> jogadores selecionados
              </div>
              <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                ➔ {estimatedTeamsCount} {estimatedTeamsCount === 1 ? "time" : "times"}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSortTeams}
              disabled={isSorting || activeCount < 2}
              className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 transition-all cursor-pointer"
            >
              {isSorting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Sorteando times...</span>
                </>
              ) : teams.length > 0 ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Re-sortear Times Aleatoriamente</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Sortear Times Aleatoriamente</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          RESULTADO DOS TIMES SORTEADOS
          ======================================================== */}
      {teams.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Escalação Definida</span>
                <span className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-medium">
                  {teams.length} equipes
                </span>
              </h3>
              {drawnAt && (
                <p className="text-[11px] text-slate-400">
                  Sorteio realizado em {new Date(drawnAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {canEdit && (
                <button
                  type="button"
                  onClick={handleSaveTeams}
                  disabled={isSaving}
                  className="py-2 px-3 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Salvando times...</span>
                    </>
                  ) : saveSuccess ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">Escalação Salva!</span>
                    </>
                  ) : (
                    <span>Salvar Escalação</span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleClearTeams}
                disabled={isClearing}
                className="p-2 text-slate-400 hover:text-rose-500 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                title="Limpar divisão dos times"
              >
                {isClearing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Grid de Cards dos Times */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {teams.map((team, idx) => {
              const theme = TEAM_THEMES[idx % TEAM_THEMES.length];
              return (
                <div
                  key={team.id}
                  className={`rounded-2xl border ${theme.border} bg-white dark:bg-[#0f172a] shadow-sm overflow-hidden flex flex-col`}
                >
                  {/* Top Bar do Time */}
                  <div className={`p-3.5 ${theme.bg} border-b ${theme.border} flex items-center justify-between`}>
                    <div className="flex items-center gap-2">
                      <span className={`w-3.5 h-3.5 rounded-full ${theme.dot} inline-block shrink-0 shadow-xs`} />
                      <h4 className={`text-sm font-black ${theme.text}`}>
                        {team.name}
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-black/40 text-slate-700 dark:text-slate-200 shadow-2xs">
                      {team.members.length} {team.members.length === 1 ? "jogador" : "jogadores"}
                    </span>
                  </div>

                  {/* Lista de Jogadores */}
                  <div className="p-3 flex-1 space-y-1.5 divide-y divide-slate-100 dark:divide-slate-800/60">
                    {team.members.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-4 text-center">
                        Nenhum jogador neste time.
                      </p>
                    ) : (
                      team.members.map((member, mIdx) => (
                        <div
                          key={member.id}
                          className="pt-1.5 first:pt-0 flex items-center justify-between gap-2 group"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[11px] font-black text-slate-400 w-4 text-right shrink-0">
                              {mIdx + 1}.
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                {member.name}
                              </p>
                              {member.familyName && member.familyName !== member.name && (
                                <p className="text-[10px] text-slate-400 truncate">
                                  {member.familyName}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {/* Status de Pagamento */}
                            {member.paymentStatus === "PAID" ? (
                              <span
                                title="Cota Paga"
                                className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-md"
                              >
                                Pago
                              </span>
                            ) : (
                              <span
                                title="Pagamento Pendente"
                                className="text-[10px] font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded-md"
                              >
                                Pendente
                              </span>
                            )}

                            {/* Dropdown para Mover Jogador para outro Time */}
                            {teams.length > 1 && canEdit && (
                              <select
                                title="Mover para outro time"
                                value=""
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleMovePlayer(member.id, e.target.value);
                                  }
                                }}
                                className="text-[10px] py-1 px-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 focus:outline-none cursor-pointer"
                              >
                                <option value="" disabled>
                                  Mover...
                                </option>
                                {teams
                                  .filter((other) => other.id !== team.id)
                                  .map((other) => (
                                    <option key={other.id} value={other.id}>
                                      ➔ {other.name}
                                    </option>
                                  ))}
                              </select>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Empty State do Sorteio */
        <div className="p-8 rounded-3xl bg-white dark:bg-[#0f172a] border border-dashed border-slate-200 dark:border-slate-800 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
            <Shuffle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Nenhum time sorteado ainda
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
              Informe quantos jogadores cada equipe deve ter acima e toque em{" "}
              <strong>"Sortear Times Aleatoriamente"</strong> para ver a divisão pronta.
            </p>
          </div>
        </div>
      )}

      {/* ========================================================
          GERENCIAR JOGADORES DO SORTEIO (SELEÇÃO & CONVIDADOS)
          ======================================================== */}
      <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Participantes para o Sorteio ({players.length})</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Desmarque quem não for jogar (machucado, torcida ou organizador) para não entrar no sorteio.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={selectAll}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline py-1 px-2"
            >
              Marcar Todos
            </button>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <button
              type="button"
              onClick={deselectAll}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 py-1 px-2"
            >
              Desmarcar Todos
            </button>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <button
              type="button"
              onClick={() => setShowAddGuest(!showAddGuest)}
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 py-1.5 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Convidado Avulso</span>
            </button>
          </div>
        </div>

        {/* Formulário para Adicionar Convidado Avulso */}
        {showAddGuest && (
          <form
            onSubmit={handleAddGuest}
            className="p-3.5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <input
              type="text"
              required
              autoFocus
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Nome do convidado (ex: Paulinho, Goleiro Convidado)"
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs sm:text-sm"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 sm:flex-none py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer shadow-sm"
              >
                Adicionar
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAddGuest(false);
                  setGuestName("");
                }}
                className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* Lista de Jogadores para Seleção */}
        {players.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ainda não há participantes confirmados neste evento. Compartilhe o link de convite ou adicione convidados avulsos!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-80 overflow-y-auto pr-1">
            {players.map((p) => {
              const isSelected = selectedPlayerIds.has(p.id);
              return (
                <label
                  key={p.id}
                  className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                    isSelected
                      ? "border-emerald-300 dark:border-emerald-700/80 bg-emerald-50/40 dark:bg-emerald-950/20"
                      : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 opacity-60"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => togglePlayerSelection(p.id)}
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate">
                        {p.name}
                      </span>
                      {p.isGuest ? (
                        <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold block">
                          Avulso
                        </span>
                      ) : p.familyName ? (
                        <span className="text-[10px] text-slate-400 block truncate">
                          {p.familyName}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {p.isGuest && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleRemoveGuest(p.id);
                      }}
                      className="text-slate-400 hover:text-rose-500 p-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      title="Remover convidado avulso"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
