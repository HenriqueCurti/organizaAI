"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import {
  Calendar,
  MapPin,
  Flame,
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  Zap,
  Sliders,
  DollarSign,
  Users,
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  ExternalLink,
  LocateFixed,
  Search,
  Trophy,
} from "lucide-react";
import { parseLocationInput, getGoogleMapsUrl } from "@/lib/maps";

interface InitialCostItem {
  id: string;
  name: string;
  amount: string;
  category: string;
}

export default function NewEventPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => {
        if (res.status === 401) {
          router.push("/login?from=/eventos/novo");
        }
      })
      .catch(() => {});
  }, [router]);

  // Modo de criação: "QUICK" (Modo Rápido) vs "DETAILED" (Modo Completo)
  const [mode, setMode] = useState<"QUICK" | "DETAILED">("QUICK");

  // Formulário geral
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    startDate: "",
    endDate: "",
    locationName: "",
    locationUrl: "",
    latitude: null as number | null,
    longitude: null as number | null,
    minPayingAge: 12,
    enableBbq: true,
    eventType: "CHURRASCO" as "CHURRASCO" | "ESPORTIVO",
    pixKeyType: "CPF",
    pixKey: "",
    pixReceiverName: "",
  });

  const [rawLocationInput, setRawLocationInput] = useState("");
  const [isGettingGps, setIsGettingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const handleLocationUrlChange = (val: string) => {
    setRawLocationInput(val);
    const parsed = parseLocationInput(val);
    setFormData((prev) => ({
      ...prev,
      locationUrl: parsed.locationUrl,
      latitude: parsed.latitude,
      longitude: parsed.longitude,
    }));
  };

  const handleUseCurrentLocation = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setGpsError("Geolocalização não é suportada neste navegador.");
      return;
    }
    setIsGettingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
        setRawLocationInput(`${lat}, ${lng}`);
        setFormData((prev) => ({
          ...prev,
          locationUrl: url,
          latitude: lat,
          longitude: lng,
          locationName: prev.locationName || "Localização GPS",
        }));
        setIsGettingGps(false);
      },
      (err) => {
        console.warn("Erro ao obter GPS:", err);
        setIsGettingGps(false);
        if (err.code === 1) {
          setGpsError("Permissão de localização foi recusada no navegador.");
        } else {
          setGpsError("Não foi possível obter a posição GPS no momento.");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSearchOnMaps = () => {
    const query = formData.locationName.trim();
    const url = query
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
      : "https://www.google.com/maps";
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // Campos específicos do Modo Rápido (Estimativa)
  const [estimatedAttendees, setEstimatedAttendees] = useState<string>("50");
  const [estimatedPayingAttendees, setEstimatedPayingAttendees] = useState<string>("35");

  // Custos iniciais no Modo Rápido
  const [initialCosts, setInitialCosts] = useState<InitialCostItem[]>([
    { id: "1", name: "Aluguel da Chácara / Rancho", amount: "3500", category: "ACOMODACAO" },
    { id: "2", name: "Bebidas e Suprimentos", amount: "1500", category: "ALIMENTACAO" },
  ]);

  // Cálculos do simulador instantâneo
  const totalCost = initialCosts.reduce((acc, c) => acc + (parseFloat(c.amount) || 0), 0);
  const totalPeople = parseInt(estimatedAttendees) || 0;
  const payingCount = Math.min(totalPeople, parseInt(estimatedPayingAttendees) || 0);
  const exemptCount = Math.max(0, totalPeople - payingCount);
  const estimatedQuota = payingCount > 0 ? (totalCost / payingCount).toFixed(2) : "0.00";

  const handleAddCost = () => {
    setInitialCosts([
      ...initialCosts,
      {
        id: Math.random().toString(),
        name: "",
        amount: "",
        category: "OUTROS",
      },
    ]);
  };

  const handleRemoveCost = (id: string) => {
    setInitialCosts(initialCosts.filter((c) => c.id !== id));
  };

  const handleUpdateCost = (id: string, field: keyof InitialCostItem, val: string) => {
    setInitialCosts(
      initialCosts.map((c) => (c.id === id ? { ...c, [field]: val } : c))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    try {
      const payload: any = {
        ...formData,
        locationName: formData.locationName.trim() || undefined,
        locationUrl: formData.locationUrl.trim() || undefined,
        latitude: formData.latitude ?? undefined,
        longitude: formData.longitude ?? undefined,
        creationMode: mode,
      };

      if (mode === "QUICK") {
        payload.estimatedAttendees = totalPeople;
        payload.estimatedPayingAttendees = payingCount;
        payload.initialCosts = initialCosts
          .filter((c) => c.name.trim().length > 0 && parseFloat(c.amount) > 0)
          .map((c) => ({
            name: c.name.trim(),
            amount: parseFloat(c.amount),
            category: c.category,
          }));
      }

      const res = await fetch("/api/eventos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Erro ao criar evento");
        setLoading(false);
        return;
      }

      router.push(`/eventos/${data.event.id}`);
    } catch {
      setError("Falha de conexão ao salvar evento");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#080d1a]">
      <Navbar />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors mb-4 sm:mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para o Painel
        </Link>

        <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Criar Novo Evento
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Escolha o formato e a forma mais conveniente para criar seu evento.
            </p>
          </div>

          {/* Seletor do Tipo de Evento (Mobile-First Cards) */}
          <div className="mb-6 space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Qual o Formato do Evento?
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setFormData((prev) => ({
                    ...prev,
                    eventType: "CHURRASCO",
                    enableBbq: true,
                    minPayingAge: 12,
                  }));
                  if (initialCosts.some((c) => c.name.includes("Quadra") || c.name.includes("Bolas"))) {
                    setInitialCosts([
                      { id: "1", name: "Aluguel da Chácara / Rancho", amount: "3500", category: "ACOMODACAO" },
                      { id: "2", name: "Bebidas e Suprimentos", amount: "1500", category: "ALIMENTACAO" },
                    ]);
                    setEstimatedAttendees("50");
                    setEstimatedPayingAttendees("35");
                  }
                }}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3.5 ${
                  formData.eventType === "CHURRASCO"
                    ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20"
                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white block">
                      Churrasco & Social
                    </span>
                    {formData.eventType === "CHURRASCO" && (
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    Com <strong>Churrascômetro</strong> automático para cálculo de carnes e bebidas por faixa etária.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFormData((prev) => ({
                    ...prev,
                    eventType: "ESPORTIVO",
                    enableBbq: false,
                    minPayingAge: 0,
                  }));
                  if (initialCosts.some((c) => c.name.includes("Chácara") || c.name.includes("Rancho"))) {
                    setInitialCosts([
                      { id: "1", name: "Aluguel da Quadra / Campo", amount: "250", category: "ACOMODACAO" },
                      { id: "2", name: "Bolas e Coletes", amount: "50", category: "OUTROS" },
                    ]);
                    setEstimatedAttendees("18");
                    setEstimatedPayingAttendees("18");
                  }
                }}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3.5 ${
                  formData.eventType === "ESPORTIVO"
                    ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-blue-500/20"
                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
                  <Trophy className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white block">
                      Evento Esportivo / Futebol
                    </span>
                    {formData.eventType === "ESPORTIVO" && (
                      <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    Substitui o churrasco pelo <strong>Sorteador de Times aleatório</strong> e rateio da quadra/campo.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Seletor de Modo (Mobile-First Switcher) */}
          <div className="grid grid-cols-2 p-1.5 bg-slate-100 dark:bg-slate-900/80 rounded-2xl mb-8 gap-1">
            <button
              type="button"
              onClick={() => setMode("QUICK")}
              className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-semibold text-xs sm:text-sm transition-all ${
                mode === "QUICK"
                  ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Zap className="w-4 h-4 text-emerald-500" />
              <span>Modo Rápido</span>
              <span className="hidden sm:inline-block text-[10px] bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded-full font-bold">
                Mais Ágil
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMode("DETAILED")}
              className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-semibold text-xs sm:text-sm transition-all ${
                mode === "DETAILED"
                  ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Sliders className="w-4 h-4 text-slate-400" />
              <span>Modo Detalhado</span>
            </button>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center gap-3 text-rose-700 dark:text-rose-300 text-xs sm:text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Informações Básicas do Evento (Comum a ambos) */}
            <div className="space-y-4">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                1. Informações Básicas
              </h2>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nome do Evento *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder={
                    formData.eventType === "ESPORTIVO"
                      ? "Ex: Futebol de Quarta-feira, Pelada dos Amigos"
                      : "Ex: Rancho de Fim de Ano 2026"
                  }
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Data de Início *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Data de Término *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  />
                </div>
              </div>

              {/* Seção de Localização Inteligente */}
              <div className="space-y-3 pt-2">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {formData.eventType === "ESPORTIVO"
                        ? "Nome da Quadra / Campo (Opcional)"
                        : "Nome do Local / Chácara (Opcional)"}
                    </label>
                    <button
                      type="button"
                      onClick={handleSearchOnMaps}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                      title="Pesquisar local no Google Maps para pegar o link ou endereço"
                    >
                      <Search className="w-3 h-3" />
                      Buscar no Maps
                    </button>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      value={formData.locationName}
                      onChange={(e) => setFormData({ ...formData, locationName: e.target.value })}
                      placeholder={
                        formData.eventType === "ESPORTIVO"
                          ? "Ex: Arena Gol de Placa - Quadra Society 2"
                          : "Ex: Rancho Recanto dos Pássaros - Rifaina, SP"
                      }
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Link do Google Maps ou Coordenadas GPS (Opcional)
                    </label>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={rawLocationInput}
                      onChange={(e) => handleLocationUrlChange(e.target.value)}
                      placeholder="Cole o link do Google Maps (ex: maps.app.goo.gl/...) ou coordenadas (-20.4851, -47.4567)"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                    />
                  </div>

                  {/* Ações Mobile-First de Geolocalização */}
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={handleUseCurrentLocation}
                      disabled={isGettingGps}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors disabled:opacity-50 min-h-[40px]"
                    >
                      {isGettingGps ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <LocateFixed className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      )}
                      <span>{isGettingGps ? "Obtendo GPS..." : "Usar meu GPS atual"}</span>
                    </button>

                    {getGoogleMapsUrl(formData) && (
                      <a
                        href={getGoogleMapsUrl(formData)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors min-h-[40px]"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Testar no mapa ↗</span>
                      </a>
                    )}
                  </div>

                  {gpsError && (
                    <p className="text-xs text-rose-500 dark:text-rose-400 mt-1.5 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {gpsError}
                    </p>
                  )}

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    💡 <strong>Dica:</strong> Cole o link copiado do Google Maps no celular ou use suas coordenadas. Os convidados poderão abrir o mapa e traçar rota com um toque!
                  </p>
                </div>
              </div>

              {mode === "DETAILED" && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Descrição ou Orientações Gerais
                  </label>
                  <textarea
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Ex: Levar roupa de banho, repelente e itens pessoais."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  />
                </div>
              )}
            </div>

            {/* CONTEÚDO DO MODO RÁPIDO */}
            {mode === "QUICK" && (
              <>
                {/* Previsão de Pessoas */}
                <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      2. Previsão de Participantes
                    </h2>
                    <span className="text-[11px] text-slate-400">Sem precisar de nomes agora</span>
                  </div>

                  <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Total de Pessoas Estimadas *
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <Users className="w-4 h-4" />
                          </div>
                          <input
                            type="number"
                            min={1}
                            required
                            value={estimatedAttendees}
                            onChange={(e) => setEstimatedAttendees(e.target.value)}
                            placeholder="Ex: 50"
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Quantos São Pagantes? *
                        </label>
                        <div className="relative">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                            <DollarSign className="w-4 h-4" />
                          </div>
                          <input
                            type="number"
                            min={1}
                            max={totalPeople || undefined}
                            required
                            value={estimatedPayingAttendees}
                            onChange={(e) => setEstimatedPayingAttendees(e.target.value)}
                            placeholder="Ex: 35"
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between text-xs pt-2 border-t border-slate-200/60 dark:border-slate-800 gap-2">
                      <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                        <span>{payingCount} pagantes</span>
                        <span className="text-slate-300 dark:text-slate-700">•</span>
                        <span>{exemptCount} isentos (crianças)</span>
                      </div>
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Os convidados poderão confirmar pelo link de convite
                      </span>
                    </div>
                  </div>
                </div>

                {/* Custos Iniciais & Simulador de Cota em Tempo Real */}
                <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      3. Custos Previstos & Rateio
                    </h2>
                    <button
                      type="button"
                      onClick={handleAddCost}
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 py-1 px-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar Custo
                    </button>
                  </div>

                  {/* Lista de custos iniciais */}
                  <div className="space-y-2.5">
                    {initialCosts.map((cost) => (
                      <div
                        key={cost.id}
                        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800"
                      >
                        <input
                          type="text"
                          value={cost.name}
                          onChange={(e) => handleUpdateCost(cost.id, "name", e.target.value)}
                          placeholder="Ex: Rancho, Bebidas, Carvão..."
                          className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                        />
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1 sm:w-36">
                            <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center text-xs text-slate-400 pointer-events-none">
                              R$
                            </span>
                            <input
                              type="number"
                              step="any"
                              value={cost.amount}
                              onChange={(e) => handleUpdateCost(cost.id, "amount", e.target.value)}
                              placeholder="0.00"
                              className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold"
                            />
                          </div>
                          {initialCosts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveCost(cost.id)}
                              className="p-2 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Card do Simulador Instantâneo de Cota */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-md">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-200" />
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-100">
                          Simulação em Tempo Real
                        </span>
                      </div>
                      <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full font-medium">
                        {payingCount} cotas
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-1">
                      <div>
                        <span className="text-[11px] text-emerald-100 block">Total Previsto</span>
                        <span className="text-lg sm:text-2xl font-black">
                          R$ {totalCost.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] text-emerald-100 block">Cota por Pagante</span>
                        <span className="text-xl sm:text-3xl font-black text-amber-200">
                          R$ {parseFloat(estimatedQuota).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* CONTEÚDO DO MODO DETALHADO */}
            {mode === "DETAILED" && (
              <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {formData.eventType === "ESPORTIVO"
                    ? "2. Regras do Evento Esportivo & Sorteio de Times"
                    : "2. Regras de Rateio & Churrasco"}
                </h2>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
                  {formData.eventType === "ESPORTIVO" ? (
                    <div className="flex items-start gap-3">
                      <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 shrink-0">
                        <Trophy className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                          Sorteador de Times Equilibrados e Aleatórios
                        </span>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          O sistema contará com o recurso de divisão automática dos times. O organizador escolhe a quantidade de jogadores por time (ex: 5 por equipe) e o sistema sorteia de forma justa e rápida, eliminando a dor da tradicional "bilinha".
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                            Idade Mínima para Pagamento da Cota
                          </label>
                          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
                            {formData.minPayingAge} anos
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                          Participantes com idade menor que essa serão classificados como isentos de custo.
                        </p>
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={formData.minPayingAge}
                          onChange={(e) =>
                            setFormData({ ...formData, minPayingAge: parseInt(e.target.value) || 0 })
                          }
                          className="w-32 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                        />
                      </div>

                      <div className="pt-3 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Flame className="w-5 h-5 text-amber-500" />
                          <div>
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                              Ativar Churrascômetro
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Calcula automaticamente carnes e refrigerantes/sucos
                            </span>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={formData.enableBbq}
                          onChange={(e) => setFormData({ ...formData, enableBbq: e.target.checked })}
                          className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Dados de Pagamento Pix (Opcional em ambos) */}
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {mode === "QUICK" ? "4. Chave Pix (Opcional)" : "3. Recebimento Pix (Custo Zero)"}
                </h2>
                <span className="text-[11px] text-slate-400">Pode configurar depois</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tipo de Chave
                  </label>
                  <select
                    value={formData.pixKeyType}
                    onChange={(e) => setFormData({ ...formData, pixKeyType: e.target.value })}
                    className="w-full px-3 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white text-sm"
                  >
                    <option value="CPF">CPF</option>
                    <option value="CNPJ">CNPJ</option>
                    <option value="EMAIL">E-mail</option>
                    <option value="PHONE">Telefone</option>
                    <option value="RANDOM">Chave Aleatória</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Chave Pix
                  </label>
                  <input
                    type="text"
                    value={formData.pixKey}
                    onChange={(e) => setFormData({ ...formData, pixKey: e.target.value })}
                    placeholder="Ex: 123.456.789-00 ou seu-pix@banco.com"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nome do Titular
                </label>
                <input
                  type="text"
                  value={formData.pixReceiverName}
                  onChange={(e) => setFormData({ ...formData, pixReceiverName: e.target.value })}
                  placeholder="Ex: Henrique Curti"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                />
              </div>
            </div>

            {/* Botão de Finalização */}
            <div className="pt-4">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 transition-all hover:shadow-none cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Criando evento...</span>
                  </>
                ) : mode === "QUICK" ? (
                  <>
                    <Zap className="w-5 h-5 text-amber-300" />
                    <span>Criar Evento Instantâneo</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </>
                ) : (
                  <>
                    <span>Criar Evento & Ir para o Painel</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
