import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { z } from "zod";

const saveTeamsSchema = z.object({
  playersPerTeam: z.coerce.number().min(2).max(100),
  drawnAt: z.string().optional(),
  teams: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      color: z.string().optional(),
      members: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          isPaying: z.boolean().optional(),
          paymentStatus: z.string().optional(),
          isGuest: z.boolean().optional(),
        })
      ),
    })
  ),
});

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params;

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: {
      families: {
        include: {
          members: {
            orderBy: { name: "asc" },
          },
        },
      },
    },
  });

  if (!event || event.deletedAt) {
    return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 });
  }

  // Coleta todos os jogadores confirmados de todas as famílias
  const players = event.families.flatMap((f) =>
    f.members.map((m) => ({
      id: m.id,
      name: m.name,
      gender: m.gender,
      age: m.age,
      isPaying: m.isPaying,
      familyName: f.familyName,
      paymentStatus: f.paymentStatus,
    }))
  );

  let teamsData = null;
  if (event.teamsData) {
    try {
      teamsData = JSON.parse(event.teamsData);
    } catch {
      teamsData = null;
    }
  }

  return NextResponse.json({
    eventType: event.eventType,
    teamsData,
    players,
  });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params;
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { members: { where: { userId: user.id } } },
  });

  if (!event || event.deletedAt) {
    return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 });
  }

  const isOwner = event.creatorId === user.id;
  const canEdit = isOwner || Boolean(event.members[0]?.canEdit);

  if (!canEdit) {
    return NextResponse.json(
      { error: "Sem permissão para alterar os times deste evento" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = saveTeamsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados dos times inválidos" },
        { status: 400 }
      );
    }

    const payload = {
      ...parsed.data,
      drawnAt: parsed.data.drawnAt || new Date().toISOString(),
    };

    const updated = await prisma.event.update({
      where: { id: eventId },
      data: {
        teamsData: JSON.stringify(payload),
      },
    });

    return NextResponse.json({
      success: true,
      teamsData: payload,
    });
  } catch (error) {
    console.error("Erro ao salvar divisão de times:", error);
    return NextResponse.json(
      { error: "Erro interno ao salvar divisão de times" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: eventId } = await params;
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const event = await prisma.event.findUnique({
    where: { id: eventId },
    include: { members: { where: { userId: user.id } } },
  });

  if (!event || event.deletedAt) {
    return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 });
  }

  const isOwner = event.creatorId === user.id;
  const canEdit = isOwner || Boolean(event.members[0]?.canEdit);

  if (!canEdit) {
    return NextResponse.json(
      { error: "Sem permissão para limpar os times deste evento" },
      { status: 403 }
    );
  }

  await prisma.event.update({
    where: { id: eventId },
    data: {
      teamsData: null,
    },
  });

  return NextResponse.json({ success: true, teamsData: null });
}
