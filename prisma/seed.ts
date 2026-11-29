import { PrismaClient, SquadMemberStatus } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import pg from "pg"
import dotenv from "dotenv"

dotenv.config()

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  const [alexisAuthUser] = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id::text
    FROM auth.users
    WHERE lower(email) = lower(${"alexis.briet2003@gmail.com"})
    LIMIT 1
  `

  if (!alexisAuthUser) {
    throw new Error("Le compte alexis.briet2003@gmail.com est introuvable dans Supabase Auth.")
  }

  console.log("🧹 Nettoyage complet de la base...")

  await prisma.$transaction([
    prisma.admin_crm_contacts.deleteMany(),
    prisma.admin_tasks.deleteMany(),
    prisma.match_dispute_messages.deleteMany(),
    prisma.direct_messages.deleteMany(),
    prisma.direct_conversations.deleteMany(),
    prisma.match_messages.deleteMany(),
    prisma.match_media.deleteMany(),
    prisma.match_arbiters.deleteMany(),
    prisma.match_disputes.deleteMany(),
    prisma.match_map_vetos.deleteMany(),
    prisma.tournaments_match_games.deleteMany(),
    prisma.tournament_streams.deleteMany(),
    prisma.tournaments_matches.deleteMany(),
    prisma.studios.updateMany({ data: { active_match_id: null, tournament_id: null } }),
    prisma.studio_overlays.deleteMany(),
    prisma.studio_scenes_config.deleteMany(),
    prisma.studios.deleteMany(),
    prisma.tournaments_registrations.deleteMany(),
    prisma.tournaments_members.deleteMany(),
    prisma.tournament_prizes.deleteMany(),
    prisma.tournament_sponsors.deleteMany(),
    prisma.tournaments_stages.deleteMany(),
    prisma.tournaments.deleteMany(),
    prisma.squads_members.deleteMany(),
    prisma.squads.deleteMany(),
    prisma.rosters_members.deleteMany(),
    prisma.rosters.deleteMany(),
    prisma.clubs_members.deleteMany(),
    prisma.clubs.deleteMany(),
    prisma.invitations.deleteMany(),
    prisma.notifications.deleteMany(),
    prisma.stripe_subscriptions.deleteMany(),
    prisma.user_game_accounts.deleteMany(),
    prisma.sponsors.deleteMany(),
    prisma.games.deleteMany(),
    prisma.users.deleteMany(),
    prisma.club_roles.deleteMany(),
    prisma.team_roles.deleteMany(),
    prisma.squad_types.deleteMany(),
    prisma.squad_member_roles.deleteMany(),
    prisma.tournament_statuses.deleteMany(),
    prisma.tournament_member_roles.deleteMany(),
    prisma.tournament_stage_types.deleteMany(),
    prisma.tournament_stage_statuses.deleteMany(),
    prisma.bo_options.deleteMany(),
    prisma.tournament_registration_statuses.deleteMany(),
    prisma.match_statuses.deleteMany(),
    prisma.match_media_types.deleteMany(),
    prisma.veto_actions.deleteMany(),
    prisma.dispute_statuses.deleteMany(),
    prisma.overlay_types.deleteMany(),
    prisma.invitation_target_types.deleteMany(),
  ])

  console.log("📚 Insertion de toutes les tables de référence...")

  await prisma.club_roles.createMany({
    data: [
      { code: "OWNER", label: "Propriétaire", is_default: true },
      { code: "MANAGER", label: "Manager", is_default: false },
      { code: "COACH", label: "Coach", is_default: false },
      { code: "USER", label: "Membre", is_default: false },
    ],
  })

  await prisma.team_roles.createMany({
    data: [
      { code: "CAPTAIN", label: "Capitaine", is_default: true },
      { code: "PLAYER", label: "Joueur", is_default: false },
      { code: "SUB", label: "Remplaçant", is_default: false },
    ],
  })

  await prisma.squad_types.createMany({
    data: [
      { code: "RANKED", label: "Classement / Ranked", is_default: true },
      { code: "FUN", label: "Détente / Casual", is_default: false },
      { code: "TRAINING", label: "Entraînement / Scrim", is_default: false },
      { code: "TOURNAMENT", label: "Préparation tournoi", is_default: false },
    ],
  })

  await prisma.squad_member_roles.createMany({
    data: [
      { code: "LEADER", label: "Leader d'escouade", is_default: true },
      { code: "MEMBER", label: "Membre", is_default: false },
      { code: "OWNER", label: "Créateur", is_default: false },
      { code: "PLAYER", label: "Joueur", is_default: false },
    ],
  })

  await prisma.tournament_statuses.createMany({
    data: [
      { code: "UPCOMING", label: "À venir", is_default: false },
      { code: "REGISTRATION", label: "Inscriptions ouvertes", is_default: true },
      { code: "ONGOING", label: "En cours", is_default: false },
      { code: "FINISHED", label: "Terminé", is_default: false },
    ],
  })

  await prisma.tournament_member_roles.createMany({
    data: [
      { code: "ADMIN", label: "Administrateur tournoi", is_default: true },
      { code: "CASTER", label: "Caster", is_default: false },
      { code: "ARBITER", label: "Arbitre", is_default: false },
      { code: "STAFF", label: "Staff", is_default: false },
    ],
  })

  await prisma.tournament_stage_types.createMany({
    data: [
      { code: "BRACKET", label: "Arbre à élimination", is_default: true },
      { code: "ROUND_ROBIN", label: "Phase de poules", is_default: false },
    ],
  })

  await prisma.tournament_stage_statuses.createMany({
    data: [
      { code: "PENDING", label: "En attente", is_default: true },
      { code: "RUNNING", label: "En cours", is_default: false },
      { code: "COMPLETED", label: "Terminé", is_default: false },
    ],
  })

  await prisma.bo_options.createMany({
    data: [
      { code: "BO1", label: "Best of 1", is_default: true },
      { code: "BO3", label: "Best of 3", is_default: false },
      { code: "BO5", label: "Best of 5", is_default: false },
    ],
  })

  await prisma.tournament_registration_statuses.createMany({
    data: [
      { code: "CONFIRMED", label: "Confirmé", is_default: true },
      { code: "PENDING", label: "En attente de validation", is_default: false },
      { code: "REJECTED", label: "Refusé", is_default: false },
    ],
  })

  await prisma.match_statuses.createMany({
    data: [
      { code: "SCHEDULED", label: "Planifié", is_default: true },
      { code: "LIVE", label: "En direct", is_default: false },
      { code: "COMPLETED", label: "Terminé", is_default: false },
      { code: "DISPUTED", label: "Litige en cours", is_default: false },
    ],
  })

  await prisma.match_media_types.createMany({
    data: [
      { code: "SCREENSHOT", label: "Capture d'écran", is_default: true },
      { code: "DEMO", label: "Démo / Replay", is_default: false },
    ],
  })

  await prisma.veto_actions.createMany({
    data: [
      { code: "BAN", label: "Ban de carte", is_default: true },
      { code: "PICK", label: "Choix de carte", is_default: false },
    ],
  })

  await prisma.dispute_statuses.createMany({
    data: [
      { code: "OPEN", label: "Ouvert", is_default: true },
      { code: "RESOLVED", label: "Résolu", is_default: false },
      { code: "CLOSED", label: "Fermé", is_default: false },
    ],
  })

  await prisma.overlay_types.createMany({
    data: [
      { code: "SCOREBOARD", label: "Tableau des scores", is_default: true },
      { code: "BRACKET", label: "Arbre du tournoi", is_default: false },
      { code: "VETO", label: "Écran de veto", is_default: false },
    ],
  })

  await prisma.invitation_target_types.createMany({
    data: [
      { code: "CLUB", label: "Invitation club", is_default: true },
      { code: "ROSTER", label: "Invitation roster", is_default: false },
      { code: "SQUAD", label: "Invitation escouade", is_default: false },
      { code: "TOURNAMENT", label: "Inscription au tournoi", is_default: false },
      { code: "TOURNAMENT_STAFF", label: "Staff du tournoi", is_default: false },
    ],
  })

  console.log("🎮 Création des jeux...")
  const gameNames = ["Valorant", "Counter-Strike 2", "League of Legends", "Rocket League", "Apex Legends", "Fortnite"]
  const games = await Promise.all(gameNames.map((name) => prisma.games.create({ data: { name } })))

  console.log("👥 Création de 24 utilisateurs, comptes de jeu et abonnements...")
  const users = await Promise.all(
    Array.from({ length: 24 }, (_, index) => {
      const number = index + 1
      return prisma.users.create({
        data: {
          ...(number === 1 ? { id: alexisAuthUser.id } : {}),
          email: number === 1 ? "alexis.briet2003@gmail.com" : `gamer.${String(number).padStart(2, "0")}@hubgamers.test`,
          display_name: number === 1 ? "Alexis Briet" : `Joueur ${String(number).padStart(2, "0")}`,
        },
      })
    }),
  )

  for (const [index, user] of users.entries()) {
    await prisma.user_game_accounts.createMany({
      data: [
        {
          user_id: user.id,
          game: games[index % games.length].name,
          in_game_name: `${user.display_name.replace(" ", "")}-${index + 1}`,
          game_user_id: `game-${String(index + 1).padStart(4, "0")}`,
          verified: index % 4 !== 0,
        },
        ...(index % 3 === 0
          ? [{
              user_id: user.id,
              game: games[(index + 1) % games.length].name,
              in_game_name: `${user.display_name.replace(" ", "")}-alt`,
              game_user_id: `alt-${String(index + 1).padStart(4, "0")}`,
              verified: true,
            }]
          : []),
      ],
    })

    await prisma.notifications.createMany({
      data: [
        { user_id: user.id, title: "Bienvenue sur HubGamers", message: "Votre profil est prêt pour la compétition.", type: "SYSTEM", read_at: null },
        { user_id: user.id, title: "Invitations disponibles", message: "Vous avez des invitations à consulter.", type: "INVITATION", read_at: index % 2 === 0 ? new Date() : null },
        { user_id: user.id, title: "Prochain match", message: "Votre prochain match a été planifié.", type: "MATCH", read_at: null },
      ],
    })
  }

  const planIds = ["player-plus", "player-pro", "organizer-plus", "organizer-pro", "club-plus", "club-pro", "studio-plus", "studio-pro"]
  for (const [index, planId] of planIds.entries()) {
    const user = users[index]
    await prisma.stripe_subscriptions.create({
      data: {
        user_id: user.id,
        stripe_subscription_id: null,
        stripe_checkout_session_id: null,
        stripe_customer_id: null,
        stripe_price_id: null,
        plan_id: planId,
        status: index % 5 === 4 ? "past_due" : "active",
        currency: "eur",
        amount: planId.endsWith("-pro") ? 2999 : 1499,
        interval: "month",
        interval_count: 1,
        current_period_start: new Date("2026-11-01T00:00:00.000Z"),
        current_period_end: new Date("2026-12-01T00:00:00.000Z"),
        trial_start: index % 2 === 0 ? new Date("2026-10-20T00:00:00.000Z") : null,
        trial_end: index % 2 === 0 ? new Date("2026-11-01T00:00:00.000Z") : null,
        cancel_at_period_end: index % 5 === 4,
        is_current: true,
        stripe_metadata: { platform: "hubgamers", seed: true, plan_id: planId },
        checkout_metadata: { source: "seed" },
      },
    })
  }

  await prisma.stripe_subscriptions.create({
    data: {
      user_id: users[8].id,
      plan_id: "player-plus",
      status: "canceled",
      is_current: false,
      cancel_at_period_end: false,
      canceled_at: new Date("2026-10-15T00:00:00.000Z"),
      stripe_metadata: { platform: "hubgamers", seed: true },
      checkout_metadata: { source: "seed" },
    },
  })

  await prisma.stripe_subscriptions.create({
    data: {
      user_id: users[9].id,
      plan_id: "club-pro",
      status: "trialing",
      currency: "eur",
      amount: 2999,
      interval: "month",
      interval_count: 1,
      trial_start: new Date("2026-11-20T00:00:00.000Z"),
      trial_end: new Date("2026-12-04T00:00:00.000Z"),
      is_current: true,
      stripe_metadata: { platform: "hubgamers", seed: true },
      checkout_metadata: { source: "seed" },
    },
  })

  console.log("🛡️ Création des clubs, rosters et membres...")
  const clubs = []
  const rosters = []
  for (let clubIndex = 0; clubIndex < 6; clubIndex++) {
    const club = await prisma.clubs.create({
      data: {
        name: `Équipe Cyber ${clubIndex + 1}`,
        slug: `equipe-cyber-${clubIndex + 1}`,
        description: `Structure esport test ${clubIndex + 1}, avec recrutement et plusieurs lineups.`,
        recruit_open: clubIndex % 2 === 0,
        deleted: clubIndex === 5,
      },
    })
    clubs.push(club)

    await prisma.clubs_members.createMany({
      data: [
        { user_id: users[clubIndex * 2].id, club_id: club.id, role_code: "OWNER" },
        { user_id: users[clubIndex * 2 + 1].id, club_id: club.id, role_code: "MANAGER" },
        { user_id: users[(clubIndex * 2 + 2) % users.length].id, club_id: club.id, role_code: "COACH" },
        { user_id: users[(clubIndex * 2 + 3) % users.length].id, club_id: club.id, role_code: "USER" },
      ],
    })

    for (let rosterIndex = 0; rosterIndex < 2; rosterIndex++) {
      const roster = await prisma.rosters.create({
        data: {
          name: `Lineup ${clubIndex + 1}.${rosterIndex + 1}`,
          slug: `lineup-${clubIndex + 1}-${rosterIndex + 1}`,
          platform: rosterIndex === 0 ? "PC" : "Console",
          game: games[(clubIndex + rosterIndex) % games.length].name,
          club_id: club.id,
          deleted: false,
        },
      })
      rosters.push(roster)

      await prisma.rosters_members.createMany({
        data: [
          { user_id: users[(clubIndex * 2 + rosterIndex) % users.length].id, roster_id: roster.id, role_code: "CAPTAIN" },
          { user_id: users[(clubIndex * 2 + rosterIndex + 1) % users.length].id, roster_id: roster.id, role_code: "PLAYER" },
          { user_id: users[(clubIndex * 2 + rosterIndex + 2) % users.length].id, roster_id: roster.id, role_code: "PLAYER" },
          { user_id: users[(clubIndex * 2 + rosterIndex + 3) % users.length].id, roster_id: roster.id, role_code: "SUB" },
        ],
      })
    }
  }

  for (let index = rosters.length; index < 32; index++) {
    const roster = await prisma.rosters.create({
      data: {
        name: `Équipe tournoi ${String(index + 1).padStart(2, "0")}`,
        slug: `equipe-tournoi-${String(index + 1).padStart(2, "0")}`,
        platform: "PC",
        game: games[index % games.length].name,
        club_id: clubs[index % clubs.length].id,
      },
    })
    rosters.push(roster)

    await prisma.rosters_members.create({
      data: {
        user_id: users[index % users.length].id,
        roster_id: roster.id,
        role_code: "CAPTAIN",
      },
    })
  }

  console.log("🎯 Création des escouades LFG...")
  const squads = []
  for (let index = 0; index < 12; index++) {
    const squad = await prisma.squads.create({
      data: {
        name: `Escouade ${String(index + 1).padStart(2, "0")} — ${["Ranked", "Fun", "Training", "Tournoi"][index % 4]}`,
        type_code: ["RANKED", "FUN", "TRAINING", "TOURNAMENT"][index % 4],
        game: games[index % games.length].name,
        platform: index % 3 === 0 ? "PC" : "Cross-platform",
        nb_places: 3 + (index % 3),
        micro_required: index % 2 === 0,
        level: ["Débutant", "Or / Platine", "Diamant", "Global"][index % 4],
        role_searched: ["IGL", "Support", "Entry", "Flex"][index % 4],
      },
    })
    squads.push(squad)

    await prisma.squads_members.createMany({
      data: [
        { user_id: users[index % users.length].id, squad_id: squad.id, role_code: "OWNER", status: SquadMemberStatus.JOINED },
        { user_id: users[(index + 3) % users.length].id, squad_id: squad.id, role_code: "MEMBER", status: SquadMemberStatus.JOINED },
        { user_id: users[(index + 7) % users.length].id, squad_id: squad.id, role_code: "PLAYER", status: SquadMemberStatus.INVITE },
      ],
    })
  }

  console.log("🏆 Création des sponsors et tournois...")
  const sponsors = await Promise.all(
    ["Astra Tech", "Nova Gear", "Pixel Energy", "Quantum Audio", "Zenith Displays"].map((name, index) =>
      prisma.sponsors.create({
        data: {
          name,
          logo_url: `https://hubgamers.test/logos/sponsor-${index + 1}.svg`,
          website_url: `https://sponsor-${index + 1}.example.com`,
        },
      }),
    ),
  )

  const statusCodes = ["UPCOMING", "REGISTRATION", "ONGOING", "FINISHED"]
  const tournaments = []
  for (let index = 0; index < 12; index++) {
    const game = games[index % games.length]
    const statusCode = statusCodes[index % statusCodes.length]
    const startAt = new Date(`2026-${String(11 + (index % 2)).padStart(2, "0")}-${String(1 + (index % 28)).padStart(2, "0")}T18:00:00.000Z`)
    const tournament = await prisma.tournaments.create({
      data: {
        name: `HubGamers ${game.name} Open ${index + 1}`,
        slug: `hubgamers-${game.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-open-${index + 1}`,
        game_id: game.id,
        status_code: statusCode,
        format: index % 3 === 0 ? "Élimination directe" : index % 3 === 1 ? "Round Robin" : "Double élimination",
        platform: index % 2 === 0 ? "PC" : "Console",
        cashprize: 500 + index * 250,
        prix_entree: index % 4 === 0 ? "Gratuit" : `${10 + index * 5} €`,
        nb_rosters: 8 + (index % 3) * 8,
        checkin_enabled: true,
        checkin_start_at: new Date(startAt.getTime() - 3600 * 1000),
        checkin_end_at: new Date(startAt.getTime() - 900 * 1000),
        registration_start_at: new Date(startAt.getTime() - 14 * 86400000),
        registration_end_at: new Date(startAt.getTime() - 2 * 86400000),
        start_at: startAt,
        end_at: new Date(startAt.getTime() + 2 * 86400000),
        deleted: index === 11,
      },
    })
    tournaments.push(tournament)

    await prisma.tournament_prizes.createMany({
      data: [
        { tournament_id: tournament.id, position: 1, amount: 300 + index * 150, percentage: 60 },
        { tournament_id: tournament.id, position: 2, amount: 150 + index * 75, percentage: 30 },
        { tournament_id: tournament.id, position: 3, amount: 50 + index * 25, percentage: 10 },
      ],
    })

    await prisma.tournament_sponsors.create({
      data: {
        tournament_id: tournament.id,
        sponsor_id: sponsors[index % sponsors.length].id,
        tier: ["Gold", "Silver", "Bronze"][index % 3],
      },
    })

    await prisma.tournaments_members.createMany({
      data: [
        { user_id: users[(index + 1) % users.length].id, tournament_id: tournament.id, role_code: "ADMIN" },
        { user_id: users[(index + 2) % users.length].id, tournament_id: tournament.id, role_code: "ARBITER" },
        { user_id: users[(index + 3) % users.length].id, tournament_id: tournament.id, role_code: "CASTER" },
        { user_id: users[(index + 4) % users.length].id, tournament_id: tournament.id, role_code: "STAFF" },
      ],
    })

    await prisma.tournaments_stages.createMany({
      data: [
        {
          tournament_id: tournament.id,
          name: "Phase de poules",
          type_code: "ROUND_ROBIN",
          status_code: statusCode === "FINISHED" ? "COMPLETED" : statusCode === "ONGOING" ? "RUNNING" : "PENDING",
          nb_team: 8,
          bo_code: "BO1",
          group_name: `Poule ${String.fromCharCode(65 + (index % 4))}`,
        },
        {
          tournament_id: tournament.id,
          name: "Phase finale",
          type_code: "BRACKET",
          status_code: statusCode === "FINISHED" ? "COMPLETED" : statusCode === "ONGOING" ? "RUNNING" : "PENDING",
          nb_team: 4,
          bo_code: index % 2 === 0 ? "BO3" : "BO5",
        },
      ],
    })

    const stage = await prisma.tournaments_stages.findFirst({
      where: { tournament_id: tournament.id, type_code: "BRACKET" },
    })
    if (!stage) throw new Error(`Stage manquant pour le tournoi ${tournament.id}`)

    for (let rosterIndex = 0; rosterIndex < 8; rosterIndex++) {
      const roster = rosters[(index + rosterIndex) % rosters.length]
      await prisma.tournaments_registrations.create({
        data: {
          roster_id: roster.id,
          tournament_id: tournament.id,
          tournament_slug: tournament.slug,
          status_code: ["CONFIRMED", "CONFIRMED", "PENDING", "REJECTED"][rosterIndex % 4],
          checked_in: rosterIndex % 4 !== 3,
          checked_in_at: rosterIndex % 4 !== 3 ? new Date() : null,
        },
      })
    }

    const matchStatusCodes = ["SCHEDULED", "LIVE", "COMPLETED", "DISPUTED"]
    const match = await prisma.tournaments_matches.create({
      data: {
        stage_id: stage.id,
        roster1_id: rosters[index % rosters.length].id,
        roster2_id: rosters[(index + 1) % rosters.length].id,
        winner_roster_id: matchStatusCodes[index % 4] === "COMPLETED" ? rosters[index % rosters.length].id : null,
        status_code: matchStatusCodes[index % 4],
        round_number: 1 + (index % 3),
        group_name: `Groupe ${String.fromCharCode(65 + (index % 3))}`,
        roster1_checked_in: true,
        roster2_checked_in: index % 4 !== 0,
        scheduled_at: new Date(startAt.getTime() + index * 3600000),
        started_at: index % 4 === 0 ? null : new Date(startAt.getTime() + index * 3600000),
        ended_at: index % 4 === 2 ? new Date(startAt.getTime() + 7200000) : null,
      },
    })

    await prisma.tournaments_match_games.createMany({
      data: [
        {
          match_id: match.id,
          game_number: 1,
          map_name: ["Ascent", "Dust II", "Summoner's Rift", "Neo Tokyo"][index % 4],
          roster1_score: 13,
          roster2_score: 9,
          winner_roster_id: rosters[index % rosters.length].id,
        },
        {
          match_id: match.id,
          game_number: 2,
          map_name: ["Bind", "Mirage", "Haven", "Urban Central"][index % 4],
          roster1_score: 8,
          roster2_score: 13,
          winner_roster_id: rosters[(index + 1) % rosters.length].id,
        },
      ],
    })

    await prisma.match_map_vetos.createMany({
      data: [
        { match_id: match.id, roster_id: rosters[index % rosters.length].id, map_name: "Haven", action_code: "BAN", order_number: 1 },
        { match_id: match.id, roster_id: rosters[(index + 1) % rosters.length].id, map_name: "Ascent", action_code: "PICK", order_number: 2 },
      ],
    })

    await prisma.match_arbiters.create({
      data: {
        match_id: match.id,
        user_id: users[(index + 1) % users.length].id,
      },
    })

    await prisma.match_media.createMany({
      data: [
        { match_id: match.id, uploaded_by_user_id: users[index % users.length].id, media_type_code: "SCREENSHOT", url: `https://hubgamers.test/matches/${match.id}/score.png` },
        { match_id: match.id, uploaded_by_user_id: users[(index + 1) % users.length].id, media_type_code: "DEMO", url: `https://hubgamers.test/matches/${match.id}/replay.dem` },
      ],
    })

    await prisma.match_messages.createMany({
      data: [
        { match_id: match.id, user_id: users[index % users.length].id, message: "Équipe prête pour le match." },
        { match_id: match.id, user_id: users[(index + 1) % users.length].id, message: "Check-in confirmé côté arbitre." },
      ],
    })

    const disputeStatus = ["OPEN", "RESOLVED", "CLOSED"][index % 3]
    const dispute = await prisma.match_disputes.create({
      data: {
        match_id: match.id,
        opened_by_user_id: users[index % users.length].id,
        handled_by_user_id: disputeStatus === "OPEN" ? null : users[(index + 1) % users.length].id,
        reason: `Litige de test ${index + 1}: validation du score ou problème de connexion.`,
        status_code: disputeStatus,
        resolution_notes: disputeStatus === "OPEN" ? null : "Résultat vérifié à partir des preuves.",
      },
    })

    await prisma.match_dispute_messages.createMany({
      data: [
        { dispute_id: dispute.id, user_id: users[index % users.length].id, message: "Voici la preuve du résultat." },
        { dispute_id: dispute.id, user_id: users[(index + 1) % users.length].id, message: "Analyse en cours." },
        ...(disputeStatus === "OPEN" ? [] : [{ dispute_id: dispute.id, user_id: users[(index + 1) % users.length].id, message: "Décision enregistrée." }]),
      ],
    })

    await prisma.tournament_streams.create({
      data: {
        tournament_id: tournament.id,
        match_id: index % 2 === 0 ? match.id : null,
        platform: ["Twitch", "YouTube", "Kick"][index % 3],
        channel_name: `hubgamers-live-${index + 1}`,
        stream_url: `https://stream.example.com/hubgamers-live-${index + 1}`,
        language: index % 2 === 0 ? "fr" : "en",
        is_official: true,
      },
    })
  }

  console.log("🏅 Création des tournois d'Alexis...")
  const featuredTournamentConfigs = [
    {
      name: "Alexis Briet — Open 32 équipes",
      slug: "alexis-briet-open-32-equipes",
      statusCode: "ONGOING",
      startAt: new Date("2026-11-28T18:00:00.000Z"),
      endAt: new Date("2026-12-05T22:00:00.000Z"),
      completed: false,
    },
    {
      name: "Alexis Briet — Open terminé",
      slug: "alexis-briet-open-termine",
      statusCode: "FINISHED",
      startAt: new Date("2026-10-10T18:00:00.000Z"),
      endAt: new Date("2026-10-17T22:00:00.000Z"),
      completed: true,
    },
  ] as const

  for (const config of featuredTournamentConfigs) {
    const tournament = await prisma.tournaments.create({
      data: {
        name: config.name,
        slug: config.slug,
        game_id: games[0].id,
        status_code: config.statusCode,
        format: "Phase de poules puis bracket",
        platform: "PC",
        cashprize: 3200,
        prix_entree: "Gratuit",
        nb_rosters: 32,
        checkin_enabled: true,
        registration_start_at: new Date(config.startAt.getTime() - 21 * 86400000),
        registration_end_at: new Date(config.startAt.getTime() - 86400000),
        start_at: config.startAt,
        end_at: config.endAt,
      },
    })

    await prisma.tournaments_members.create({
      data: {
        user_id: users[0].id,
        tournament_id: tournament.id,
        role_code: "ADMIN",
      },
    })

    await prisma.tournaments_registrations.createMany({
      data: rosters.map((roster, index) => ({
        roster_id: roster.id,
        tournament_id: tournament.id,
        tournament_slug: tournament.slug,
        status_code: "CONFIRMED",
        checked_in: true,
        checked_in_at: new Date(config.startAt.getTime() - 1800000 - index * 1000),
      })),
    })

    const groupStage = await prisma.tournaments_stages.create({
      data: {
        tournament_id: tournament.id,
        name: "Phase de poules",
        type_code: "ROUND_ROBIN",
        status_code: config.completed ? "COMPLETED" : "PENDING",
        nb_team: 32,
        bo_code: "BO1",
      },
    })
    const bracketStage = await prisma.tournaments_stages.create({
      data: {
        tournament_id: tournament.id,
        name: "Bracket final",
        type_code: "BRACKET",
        status_code: config.completed ? "COMPLETED" : "PENDING",
        nb_team: 8,
        bo_code: "BO3",
      },
    })

    if (config.completed) {
      for (const stage of [groupStage, bracketStage]) {
        const match = await prisma.tournaments_matches.create({
          data: {
            stage_id: stage.id,
            roster1_id: rosters[0].id,
            roster2_id: rosters[1].id,
            winner_roster_id: rosters[0].id,
            status_code: "COMPLETED",
            round_number: 1,
            roster1_checked_in: true,
            roster2_checked_in: true,
            scheduled_at: new Date(config.startAt.getTime() + 3600000),
            started_at: new Date(config.startAt.getTime() + 3600000),
            ended_at: new Date(config.startAt.getTime() + 5400000),
          },
        })
        await prisma.tournaments_match_games.create({
          data: {
            match_id: match.id,
            game_number: 1,
            map_name: "Ascent",
            roster1_score: 13,
            roster2_score: 7,
            winner_roster_id: rosters[0].id,
          },
        })
      }
    }
  }

  console.log("📺 Création des studios, scènes et overlays...")
  for (let index = 0; index < 6; index++) {
    const tournament = tournaments[index]
    const studio = await prisma.studios.create({
      data: {
        owner_user_id: users[index % users.length].id,
        name: `Studio HubCast ${index + 1}`,
        tournament_id: tournament.id,
      },
    })

    await prisma.studio_scenes_config.create({
      data: {
        studio_id: studio.id,
        primary_color: ["#00F0FF", "#8B5CF6", "#22C55E", "#F97316", "#EF4444", "#EAB308"][index],
        secondary_color: ["#8B5CF6", "#00F0FF", "#EAB308", "#EC4899", "#14B8A6", "#3B82F6"][index],
        font_family: ["Inter", "Montserrat", "Roboto", "Poppins", "DM Sans", "Sora"][index],
        show_sponsors: true,
        show_casters: true,
        custom_css: `.hubgamers-overlay-${index + 1} { border-radius: 12px; }`,
      },
    })

    await prisma.studio_overlays.createMany({
      data: [
        { studio_id: studio.id, type_code: "SCOREBOARD", access_token: `seed-scoreboard-${index + 1}`, is_enabled: true },
        { studio_id: studio.id, type_code: "BRACKET", access_token: `seed-bracket-${index + 1}`, is_enabled: index % 2 === 0 },
        { studio_id: studio.id, type_code: "VETO", access_token: `seed-veto-${index + 1}`, is_enabled: true },
      ],
    })
  }

  console.log("💬 Création des conversations directes...")
  for (let index = 0; index < 8; index++) {
    const user1 = users[index]
    const user2 = users[index + 8]
    const conversation = await prisma.direct_conversations.create({
      data: {
        user1_id: user1.id,
        user2_id: user2.id,
      },
    })
    await prisma.direct_messages.createMany({
      data: [
        { conversation_id: conversation.id, sender_id: user1.id, message: "Salut ! Tu es disponible pour jouer ?" },
        { conversation_id: conversation.id, sender_id: user2.id, message: "Oui, je peux rejoindre la prochaine session." },
        { conversation_id: conversation.id, sender_id: user1.id, message: "Parfait, je t'envoie l'invitation." },
      ],
    })
  }

  console.log("✉️ Création des invitations...")
  await prisma.invitations.createMany({
    data: [
      { code: "CLUB-INVITE-001", inviter_id: users[0].id, email: "nouveau.club@hubgamers.test", target_type_code: "CLUB", target_id: clubs[0].id, status: "WAIT", max_uses: 1, uses_count: 0, expires_at: new Date("2026-12-31T23:59:59.000Z") },
      { code: "ROSTER-INVITE-001", inviter_id: users[1].id, email: "nouveau.roster@hubgamers.test", target_type_code: "ROSTER", target_id: rosters[0].id, status: "WAIT", max_uses: 3, uses_count: 1, expires_at: new Date("2026-12-31T23:59:59.000Z") },
      { code: "SQUAD-INVITE-001", inviter_id: users[2].id, email: "nouveau.squad@hubgamers.test", target_type_code: "SQUAD", target_id: squads[0].id, status: "ACCEPTED", max_uses: 1, uses_count: 1, expires_at: new Date("2026-12-31T23:59:59.000Z") },
      { code: "TOURNAMENT-INVITE-001", inviter_id: users[3].id, email: "nouveau.tournoi@hubgamers.test", target_type_code: "TOURNAMENT", target_id: tournaments[0].id, from_id: rosters[1].id, status: "WAIT", max_uses: 1, uses_count: 0, expires_at: new Date("2026-12-31T23:59:59.000Z") },
      { code: "ARBITER-STAFF-001", inviter_id: users[4].id, email: "arbitre@hubgamers.test", target_type_code: "TOURNAMENT_STAFF", target_id: tournaments[0].id, status: "REFUSED", max_uses: 1, uses_count: 1, expires_at: new Date("2026-12-31T23:59:59.000Z") },
      { code: "CASTER-STAFF-001", inviter_id: users[5].id, email: "caster@hubgamers.test", target_type_code: "TOURNAMENT_STAFF", target_id: tournaments[1].id, status: "WAIT", max_uses: 1, uses_count: 0, expires_at: new Date("2026-12-31T23:59:59.000Z") },
    ],
  })

  console.log("🗂️ Création des données CRM et tâches admin...")
  const crmStatuses = ["new", "lead", "active", "customer", "churned"]
  await prisma.admin_crm_contacts.createMany({
    data: users.slice(0, 10).map((user, index) => ({
      user_id: user.id,
      status: crmStatuses[index % crmStatuses.length],
      notes: `Contact CRM de test ${index + 1}: suivi commercial et support.`,
    })),
  })

  await prisma.admin_tasks.createMany({
    data: [
      { title: "Valider les clubs partenaires", description: "Vérifier les informations des clubs en attente.", status: "todo", priority: "high", due_date: new Date("2026-12-02T00:00:00.000Z") },
      { title: "Préparer le tournoi annuel", description: "Contrôler les matchs, rosters et arbitres.", status: "in_progress", priority: "high", due_date: new Date("2026-12-10T00:00:00.000Z") },
      { title: "Nettoyer les anciens comptes", description: "Identifier les comptes inactifs depuis 90 jours.", status: "done", priority: "low", due_date: new Date("2026-11-20T00:00:00.000Z") },
      { title: "Relancer les abonnements past due", description: "Envoyer un rappel aux utilisateurs concernés.", status: "todo", priority: "medium", due_date: new Date("2026-12-05T00:00:00.000Z") },
    ],
  })

  console.log("✅ Seed complet terminé.")
  console.log(`Résumé: ${users.length} utilisateurs, ${clubs.length} clubs, ${rosters.length} rosters, ${squads.length} escouades, ${tournaments.length} tournois.`)
}

main()
  .catch((error) => {
    console.error("❌ Erreur lors du seeding :", error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
