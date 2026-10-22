"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import {
  Calendar,
  MapPin,
  Users,
  DollarSign,
  Plus,
  Trash2,
  CheckCircle2,
  Check,
  Copy,
  Flame,
  ArrowRight,
  ShieldCheck,
  Lock,
  Unlock,
  Clock,
  Sparkles,
  Send,
  AlertCircle,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { getGoogleMapsUrl } from "@/lib/maps";

interface PublicEvent {
  id: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string;
  locationName: string | null;
  locationUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  minPayingAge: number;
  enableBbq: boolean;
  eventType?: string;
  teamsData?: string | null;
  status: "OPEN" | "CLOSED" | "COMPLETED";
  isClosed?: boolean;
  paymentsEnabled?: boolean;
  creatorName: string;
  estimatedCostPerQuota: number;
  pixKey: string | null;
  pixKeyType: string | null;
  pixReceiverName: string | null;
  organizerPhone: string | null;
}

interface CurrentUser {
  id: string;
  name: string;
  email: string;
}

interface ExistingFamilyMember {
  id?: string;
  name: string;
  gender: string;
  age: number;
}

interface ExistingFamily {
  id: string;
  familyName: string;
  responsibleName: string;
  responsibleEmail: string;
  responsiblePhone: string | null;
  paymentStatus: string;
  members: ExistingFamilyMember[];
  payingCount: number;
  familyTotalCost: number;
  familyTotalPaid: number;
  familyPendingAmount: number;
  payments?: any[];
}

export default function PublicInvitePage({
  params,
}: {
  params: Promise<{ inviteCode: string }>;
}) {
  const { inviteCode } = use(params);
  const [event, setEvent] = useState<PublicEvent | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isCreator, setIsCreator] = useState(false);
  const [existingFamily, setExistingFamily] = useState<ExistingFamily | null>(null);
  const [existingPix, setExistingPix] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessData] = useState<any>(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Formulário do convidado
  const [formData, setFormData] = useState({
    familyName: "",
    responsibleName: "",
    responsiblePhone: "",
    responsibleEmail: "",
    createAccount: false,
    password: "",
    members: [{ name: "", gender: "MALE", age: "99" }],
  });

  useEffect(() => {
    fetch(`/api/convite/${inviteCode}`)
      .then((res) => res.json())
      .then(async (data) => {
        if (data.event) {
          setEvent(data.event);
        }
        if (data.currentUser) {
          setCurrentUser(data.currentUser);
          setFormData((prev) => ({
            ...prev,
            responsibleName: prev.responsibleName || data.currentUser.name || "",
            responsibleEmail: data.currentUser.email || "",
            members: prev.members.map((m, idx) =>
              idx === 0 ? { ...m, name: m.name || data.currentUser.name || "" } : m
            ),
          }));
        }
        if (data.isCreator) {
          setIsCreator(true);
        }
        if (data.existingFamily) {
          setExistingFamily(data.existingFamily);
          if (data.event?.id && data.event?.paymentsEnabled) {
            try {
              const pixRes = await fetch(
                `/api/eventos/${data.event.id}/pix?familyId=${data.existingFamily.id}`
              );
              const pixJson = await pixRes.json();
              if (pixJson.pix) setExistingPix(pixJson.pix);
            } catch (e) {
              console.error("Erro ao buscar Pix da família existente:", e);
            }
          }
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [inviteCode]);

  const handleResponsibleNameChange = (val: string) => {
    const updatedMembers = [...formData.members];
    if (updatedMembers.length > 0) {
      if (!updatedMembers[0].name || updatedMembers[0].name === formData.responsibleName) {
        updatedMembers[0] = { ...updatedMembers[0], name: val };
      }
    }
    setFormData({
      ...formData,
      responsibleName: val,
      members: updatedMembers,
    });
  };

  const handleAddMember = () => {
    setFormData({
      ...formData,
      members: [...formData.members, { name: "", gender: "OTHER", age: "99" }],
    });
  };

  const handleRemoveMember = (idx: number) => {
    if (idx === 0 || formData.members.length === 1) return;
    setFormData({
      ...formData,
      members: formData.members.filter((_, i) => i !== idx),
    });
  };

  // Cálculo prévio em tempo real para a família
  const payingCount = formData.members.filter((m) => {
    const age = parseInt(m.age) || 0;
    return event ? age >= event.minPayingAge : true;
  }).length;

  const exemptCount = formData.members.length - payingCount;
  const estimatedFamilyTotal = event ? payingCount * event.estimatedCostPerQuota : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const submissionData = {
        ...formData,
        responsibleEmail: formData.responsibleEmail.trim(),
        members: formData.members.map((m, idx) => ({
          ...m,
          name: m.name.trim() || (idx === 0 ? formData.responsibleName.trim() : `Convidado ${idx}`),
        })),
      };

      const res = await fetch(`/api/convite/${inviteCode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submissionData),
      });

      const data = await res.json();
      if (res.ok) {
        // Buscar payload Pix para a família recém cadastrada somente se o evento estiver com pagamentos liberados
        let pixInfo = null;
        if (event?.id && event?.paymentsEnabled) {
          const pixRes = await fetch(`/api/eventos/${event.id}/pix?familyId=${data.family.id}`);
          const pixJson = await pixRes.json();
          if (pixJson.pix) pixInfo = pixJson.pix;
        }

        setSuccessData({
          family: data.family,
          pix: pixInfo,
          payingCount,
          estimatedTotal: estimatedFamilyTotal,
        });
      } else {
        setErrorMessage(data.error || "Erro ao confirmar presença");
      }
      setSubmitting(false);
    } catch {
      setErrorMessage("Falha de conexão ao enviar confirmação. Tente novamente.");
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#080d1a]">
        <Navbar />
        <div className="flex-1 max-w-xl mx-auto w-full p-8 animate-pulse space-y-6">
          <div className="h-40 bg-slate-200 dark:bg-slate-800 rounded-3xl" />
          <div className="h-96 bg-slate-200 dark:bg-slate-800 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#080d1a]">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200">
            Convite não encontrado ou expirado
          </h2>
          <p className="text-sm text-slate-500 mt-2">
            Verifique o link enviado pelo organizador do evento.
          </p>
        </div>
      </div>
    );
  }

  const mapUrl = event ? getGoogleMapsUrl(event) : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#080d1a]">
      <Navbar />

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
        {/* Banner para o Organizador */}
        {isCreator && (
          <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white block">
                  Você é o organizador deste evento
                </span>
                <span className="text-xs text-slate-600 dark:text-slate-400">
                  Gerencie participantes, rateio, custos e configurações no painel.
                </span>
              </div>
            </div>
            <Link
              href={`/eventos/${event.id}`}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-sm transition-all shrink-0 w-full sm:w-auto"
            >
              <span>Acessar Painel do Evento</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Cabeçalho do Convite */}
        <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {event.eventType === "ESPORTIVO" ? (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 flex items-center gap-1">
                ⚽ Evento Esportivo
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
                🍖 Confraternização
              </span>
            )}

            {event.isClosed ? (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" />
                Confirmações Encerradas
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-1">
                <Unlock className="w-3.5 h-3.5" />
                Confirmações Abertas
              </span>
            )}
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Organizado por <strong className="text-slate-700 dark:text-slate-300">{event.creatorName}</strong>
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {event.title}
          </h1>

          {event.description && (
            <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
              {event.description}
            </p>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>
                {new Date(event.startDate).toLocaleDateString("pt-BR")} até{" "}
                {new Date(event.endDate).toLocaleDateString("pt-BR")}
              </span>
            </div>

            {(event.locationName || mapUrl) && (
              mapUrl ? (
                <a
                  href={mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 transition-all text-xs font-semibold group shadow-sm min-h-[44px]"
                  title="Abrir rota no Google Maps / Waze"
                >
                  <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/80 text-emerald-700 dark:text-emerald-300 shrink-0">
                    <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {event.locationName || "Ver Localização do Evento"}
                    </span>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                      Abrir rota no Google Maps
                      <ExternalLink className="w-3 h-3 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </span>
                  </div>
                </a>
              ) : (
                <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{event.locationName}</span>
                </div>
              )
            )}
          </div>

          {/* Banner Informativo sobre a Cota */}
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 flex items-start gap-3">
            <DollarSign className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <span className="font-bold text-emerald-900 dark:text-emerald-200 block text-sm">
                {event.isClosed ? "Cota Final Definitiva:" : "Cota Prevista:"} R$ {event.estimatedCostPerQuota.toFixed(2)} por pagante
              </span>
              <span className="text-emerald-700 dark:text-emerald-300/80 leading-relaxed block mt-0.5">
                {event.isClosed
                  ? `As confirmações foram encerradas e a cota foi fixada em R$ ${event.estimatedCostPerQuota.toFixed(2)}${event.eventType === "ESPORTIVO" ? " por jogador." : ` (${event.minPayingAge}+ anos pagam).`}`
                  : event.eventType === "ESPORTIVO"
                  ? "Valor estimado do rateio da quadra/campo e custos da partida por jogador. O valor final exato e a chave Pix serão liberados assim que o organizador fechar a lista!"
                  : `Valor estimado para o rateio. Pessoas com ${event.minPayingAge} anos ou mais entram no rateio (crianças são isentas). O valor final exato e a chave Pix serão liberados assim que o organizador fechar a lista!`}
              </span>
            </div>
          </div>

          {/* Times Sorteados (se já realizados pelo organizador) */}
          {event.teamsData && (() => {
            try {
              const parsedTeams = JSON.parse(event.teamsData);
              if (!parsedTeams?.teams || parsedTeams.teams.length === 0) return null;
              return (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-left">
                  <div className="flex items-center gap-2">
                    <span className="text-base">⚽</span>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      Times Já Sorteados ({parsedTeams.teams.length} equipes)
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {parsedTeams.teams.map((t: any) => (
                      <div key={t.id} className="p-3 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">{t.name}</span>
                          <span className="text-[10px] text-slate-400 font-semibold">{t.members.length} jog.</span>
                        </div>
                        <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                          {t.members.map((m: any, mIdx: number) => (
                            <li key={m.id || mIdx} className="truncate">
                              {mIdx + 1}. {m.name}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              );
            } catch {
              return null;
            }
          })()}
        </div>

        {/* Tela de Sucesso após Envio */}
        {successData ? (
          <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                Presença Confirmada!
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                A {successData.family.familyName} está confirmada na confraternização com {successData.family.members.length} participante(s).
              </p>
            </div>

            {/* Cota da Família */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left space-y-2">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Participantes Pagantes ({event.minPayingAge}+ anos):</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{successData.payingCount} pessoa(s)</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-slate-200 dark:border-slate-800">
                <span>Total da Cota da sua Família:</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  R$ {successData.estimatedTotal.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Dados do Pix somente se liberados (Evento Fechado) */}
            {event.paymentsEnabled && successData.pix ? (
              <div className="p-6 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 space-y-4">
                <div className="flex items-center justify-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                  <Sparkles className="w-4 h-4" />
                  <span>Efetue o pagamento da sua cota via Pix</span>
                </div>

                {successData.pix.qrCode && (
                  <div className="flex justify-center p-3 bg-white rounded-2xl border border-slate-200 w-fit mx-auto shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={successData.pix.qrCode}
                      alt="QR Code Pix"
                      className="w-48 h-48 rounded-lg"
                    />
                  </div>
                )}

                <button
                  onClick={() => {
                    navigator.clipboard.writeText(successData.pix.payload);
                    setCopiedPix(true);
                    setTimeout(() => setCopiedPix(false), 2500);
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  {copiedPix ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Código Pix Copiado com Sucesso!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copiar Chave Pix Copia e Cola</span>
                    </>
                  )}
                </button>

                <p className="text-[11px] text-slate-500">
                  Favorecido: <strong>{successData.pix.receiverName}</strong> ({event.pixKeyType}: {event.pixKey})
                </p>
              </div>
            ) : (
              <div className="p-5 sm:p-6 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-center space-y-2">
                <div className="flex items-center justify-center gap-2 text-amber-800 dark:text-amber-300 font-bold text-sm">
                  <Clock className="w-4 h-4" />
                  <span>Cobrança Pix em Espera</span>
                </div>
                <p className="text-xs text-amber-700 dark:text-amber-300/90 leading-relaxed max-w-md mx-auto">
                  As confirmações de presença ainda estão abertas. Assim que o organizador fechar a lista oficial de participantes, o valor final da cota será fechado e as instruções com QR Code Pix serão liberadas!
                </p>
              </div>
            )}

            {/* Seção Clara: Como Informar o Pagamento (apenas se pagamentos estiverem liberados) */}
            {event.paymentsEnabled && (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left space-y-3">
                <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Como informar que o pagamento foi realizado?</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Você pode realizar o pagamento <strong>integral ou parcial</strong>. Após fazer a transferência Pix no seu aplicativo de banco, envie o comprovante diretamente no WhatsApp do organizador (<strong>{event.creatorName}</strong>) para validação e baixa da sua cota.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    const phoneRaw = event.organizerPhone || (event.pixKeyType === "PHONE" ? event.pixKey : null) || "";
                    const phoneDigits = phoneRaw.replace(/\D/g, "");
                    const msg = [
                      `Olá, *${event.creatorName}*! Acabei de confirmar a presença da *${formData.familyName}* no evento *${event.title}*.`,
                      ``,
                      `*Cota da Família:* R$ ${successData.estimatedTotal.toFixed(2)}`,
                      `Segue o comprovante do pagamento Pix. Pode validar e dar baixa para nós? Obrigado!`
                    ].join("\n");

                    if (phoneDigits) {
                      window.open(`https://wa.me/55${phoneDigits}?text=${encodeURIComponent(msg)}`, "_blank");
                    } else {
                      navigator.clipboard.writeText(msg);
                      alert("Mensagem copiada para a área de transferência! Envie pelo WhatsApp do organizador junto com seu comprovante.");
                    }
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  <Send className="w-4 h-4 text-emerald-400" />
                  <span>Enviar Comprovante no WhatsApp do Organizador</span>
                </button>
              </div>
            )}

            <div className="pt-2">
              <Link
                href="/"
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Conhecer a plataforma OrganizaAI
              </Link>
            </div>
          </div>
        ) : existingFamily ? (
          /* Card de Presença Já Confirmada */
          <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                      Sua Presença Está Confirmada!
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Identificamos que você já confirmou a participação da sua família neste evento.
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold self-start sm:self-center ${
                  existingFamily.paymentStatus === "PAID"
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                    : existingFamily.paymentStatus === "PARTIAL"
                    ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                }`}
              >
                {existingFamily.paymentStatus === "PAID" ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Cota Quitada</span>
                  </>
                ) : existingFamily.paymentStatus === "PARTIAL" ? (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Pagamento Parcial</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Aguardando Pagamento</span>
                  </>
                )}
              </span>
            </div>

            {/* Detalhes da Família */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <span className="text-xs text-slate-400 block">Família Cadastrada</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {existingFamily.familyName}
                  </span>
                </div>
                <div className="text-left sm:text-right">
                  <span className="text-xs text-slate-400 block">Responsável</span>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {existingFamily.responsibleName} ({existingFamily.responsibleEmail})
                  </span>
                </div>
              </div>

              {/* Lista de Membros */}
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                  Participantes Confirmados ({existingFamily.members.length}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {existingFamily.members.map((m, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                    >
                      <span>{m.name}</span>

                      {m.age >= event.minPayingAge ? (
                        <span className="text-[9px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded">
                          Pagante
                        </span>
                      ) : (
                        <span className="text-[9px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">
                          Isento
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Cota e Pix se Liberado */}
            {event.isClosed ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/60 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-purple-900 dark:text-purple-300 font-medium">
                      Cota Final ({existingFamily.payingCount} pagante(s) × R$ {event.estimatedCostPerQuota.toFixed(2)}):
                    </span>
                    <span className="font-bold text-purple-950 dark:text-purple-100 text-sm">
                      R$ {existingFamily.familyTotalCost.toFixed(2)}
                    </span>
                  </div>
                  {existingFamily.familyTotalPaid > 0 && (
                    <div className="flex justify-between items-center text-xs text-emerald-700 dark:text-emerald-400">
                      <span>Total já pago:</span>
                      <span className="font-semibold">R$ {existingFamily.familyTotalPaid.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-sm font-bold pt-2 border-t border-purple-200/60 dark:border-purple-900/60">
                    <span className="text-purple-950 dark:text-purple-100">Saldo Pendente:</span>
                    <span className="text-base text-purple-700 dark:text-purple-300">
                      R$ {existingFamily.familyPendingAmount.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Dados Pix se houver pendência e chave cadastrada */}
                {existingFamily.familyPendingAmount > 0 && existingPix && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-center">
                    <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <Sparkles className="w-4 h-4 text-emerald-600" />
                      <span>Pague via Pix Copia e Cola ou QR Code</span>
                    </div>

                    {existingPix.qrCode && (
                      <div className="flex justify-center">
                        <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-200 inline-block">
                          <img
                            src={existingPix.qrCode}
                            alt="QR Code Pix"
                            className="w-48 h-48 sm:w-56 sm:h-56 mx-auto object-contain rounded-lg"
                          />
                        </div>
                      </div>
                    )}

                    {existingPix.payload && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(existingPix.payload);
                            setCopiedPix(true);
                            setTimeout(() => setCopiedPix(false), 2500);
                          }}
                          className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
                        >
                          {copiedPix ? (
                            <>
                              <Check className="w-4 h-4" />
                              <span>Código Pix Copiado!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" />
                              <span>Copiar Código Pix Copia e Cola</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300">
                <Clock className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <span className="font-bold block text-sm">Confirmações em Aberto</span>
                  <span className="leading-relaxed block mt-0.5">
                    Sua família está confirmada na lista! O rateio final exato e as instruções de pagamento via Pix serão liberados assim que o organizador fechar a lista oficial.
                  </span>
                </div>
              </div>
            )}

            {/* Ações de Navegação */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <Link
                href="/dashboard"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-black dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-semibold transition-all"
              >
                <span>Ir para Meus Eventos no Painel</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              {event.organizerPhone && (
                <a
                  href={`https://wa.me/55${event.organizerPhone.replace(/\D/g, "")}?text=${encodeURIComponent(
                    `Olá, ${event.creatorName}! Minha família (${existingFamily.familyName}) está confirmada no evento ${event.title}.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-all"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Falar com o Organizador</span>
                </a>
              )}
            </div>
          </div>
        ) : event.isClosed ? (
          <div className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Confirmações Encerradas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
                A lista de participantes para este evento foi encerrada pelo organizador (<strong>{event.creatorName}</strong>).
                Caso precise adicionar alguém ou ajustar sua presença, entre em contato diretamente com ele.
              </p>
            </div>
            {event.organizerPhone && (
              <a
                href={`https://wa.me/55${event.organizerPhone.replace(/\D/g, "")}?text=${encodeURIComponent(`Olá, ${event.creatorName}! Vi que a lista para o evento ${event.title} fechou, gostaria de falar com você sobre as confirmações.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-all"
              >
                <Send className="w-4 h-4" />
                Falar com {event.creatorName} no WhatsApp
              </a>
            )}
          </div>
        ) : (
          /* Formulário de Confirmação */
          <form
            onSubmit={handleSubmit}
            className="bg-white dark:bg-[#0f172a] rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-sm space-y-6"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Confirmar Presença da sua Família
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {currentUser
                  ? "Sua confirmação será vinculada à sua conta no OrganizaAI."
                  : "Preencha os dados abaixo. Não é necessário criar conta para confirmar!"}
              </p>
            </div>

            {currentUser ? (
              <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0 animate-pulse" />
                  <span>
                    Conectado como <strong>{currentUser.name}</strong> ({currentUser.email})
                  </span>
                </div>
                <span className="text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 px-2.5 py-1 rounded-full shrink-0 self-start sm:self-auto">
                  Sessão Ativa
                </span>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 dark:text-slate-400">
                  Já possui conta no OrganizaAI?
                </span>
                <Link
                  href={`/login?from=/convite/${inviteCode}`}
                  className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  <span>Fazer login para preencher automático</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {/* Dados da Família */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sobrenome da Família *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Família Silva"
                  value={formData.familyName}
                  onChange={(e) => setFormData({ ...formData, familyName: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Seu Nome Completo (Responsável) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Carlos Silva"
                  value={formData.responsibleName}
                  onChange={(e) => handleResponsibleNameChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  WhatsApp para Contato
                </label>
                <input
                  type="text"
                  placeholder="(11) 99999-8888"
                  value={formData.responsiblePhone}
                  onChange={(e) => setFormData({ ...formData, responsiblePhone: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Seu E-mail *
                </label>
                <input
                  type="email"
                  required
                  readOnly={Boolean(currentUser)}
                  placeholder="seuemail@exemplo.com"
                  value={formData.responsibleEmail}
                  onChange={(e) => setFormData({ ...formData, responsibleEmail: e.target.value })}
                  className={`w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm ${
                    currentUser
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed"
                      : "bg-white dark:bg-slate-900/50 text-slate-900 dark:text-white"
                  }`}
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  {currentUser
                    ? "E-mail da sua conta conectada (não pode ser alterado)."
                    : "Obrigatório para confirmação e evitar cadastros duplicados."}
                </span>
              </div>
            </div>

            {/* Seção dos Participantes */}
            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">
                    Quem vai com você? ({formData.members.length} pessoa(s))
                  </span>
                  <span className="text-[11px] text-slate-400">
                    O responsável já está incluído abaixo. Adicione os acompanhantes.
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                {formData.members.map((member, idx) => {
                  const ageNum = parseInt(member.age) || 0;
                  const isPaying = ageNum >= event.minPayingAge;
                  const isResponsible = idx === 0;

                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl border ${
                        isResponsible
                          ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40"
                          : "bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800"
                      } flex flex-col gap-2`}
                    >
                      {isResponsible && (
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            Pessoa 1 (Você / Responsável)
                          </span>
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                            Nome sincronizado automaticamente
                          </span>
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <input
                          type="text"
                          required={isResponsible}
                          placeholder={isResponsible ? "Seu nome completo" : "Nome (ex: Esposa, Filho, etc.)"}
                          value={isResponsible ? (member.name || formData.responsibleName) : member.name}
                          onChange={(e) => {
                            const updated = [...formData.members];
                            updated[idx].name = e.target.value;
                            setFormData({ ...formData, members: updated });
                          }}
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <select
                            required
                            value={Number(member.age) >= event.minPayingAge ? event.minPayingAge.toString() : "0"}
                            onChange={(e) => {
                              const updated = [...formData.members];
                              updated[idx].age = e.target.value;
                              setFormData({ ...formData, members: updated });
                            }}
                            className="w-full sm:w-36 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                          >
                            <option value={event.minPayingAge.toString()}>
                              {event.minPayingAge} anos ou mais (Pagante)
                            </option>
                            <option value="0">
                              Menor de {event.minPayingAge} anos (Isento)
                            </option>
                          </select>

                          <select
                            value={member.gender}
                            onChange={(e) => {
                              const updated = [...formData.members];
                              updated[idx].gender = e.target.value;
                              setFormData({ ...formData, members: updated });
                            }}
                            className="flex-1 sm:w-24 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                          >
                            <option value="MALE">Homem</option>
                            <option value="FEMALE">Mulher</option>
                            <option value="OTHER">Outro</option>
                          </select>

                          <span
                            className={`text-[10px] font-bold px-2 py-1.5 rounded-md shrink-0 ${
                              isPaying
                                ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                                : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {isPaying ? "Pagante" : "Isento"}
                          </span>

                          {!isResponsible && (
                            <button
                              type="button"
                              onClick={() => handleRemoveMember(idx)}
                              className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
                              title="Remover pessoa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleAddMember}
                className="w-full sm:w-auto mt-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-900/60 dark:text-emerald-300 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/50 rounded-xl transition-all"
              >
                <Plus className="w-4 h-4" />
                Adicionar Pessoa
              </button>
            </div>

            {/* Simulação em Tempo Real da Cota da Família */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Resumo da sua Família:</span>
                <span>
                  {payingCount} pagante(s) ({event.minPayingAge}+ anos)
                  {exemptCount > 0 && ` + ${exemptCount} isento(s)`}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm font-bold pt-1">
                <span className="text-slate-800 dark:text-slate-200">Cota Total Estimada:</span>
                <span className="text-base text-emerald-600 dark:text-emerald-400">
                  R$ {estimatedFamilyTotal.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Opção Sem Fricção: Criar Conta Opcional (apenas para visitantes) */}
            {!currentUser && (
              <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/80 space-y-3">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.createAccount}
                    onChange={(e) => setFormData({ ...formData, createAccount: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Desejo criar uma senha para acompanhar este evento no painel
                  </span>
                </label>

                {formData.createAccount && (
                  <div className="pt-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Definir Senha de Acesso
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      placeholder="Mínimo 6 caracteres"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
                    />
                    <span className="text-[11px] text-slate-400 mt-1 block">
                      Seu login será o e-mail informado acima.
                    </span>
                  </div>
                )}
              </div>
            )}

            {errorMessage && (
              <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-start gap-3 text-rose-700 dark:text-rose-300 text-xs">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <span className="leading-relaxed font-medium">{errorMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all min-h-[44px]"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Confirmando Presença...</span>
                </>
              ) : (
                <>
                  <span>Confirmar Presença da Família</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
