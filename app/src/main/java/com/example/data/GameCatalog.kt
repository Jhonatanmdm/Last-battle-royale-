package com.example.data

enum class GameModeOption(
    val id: String,
    val label: String,
    val shortDesc: String,
    val maxPlayers: Int,
    val teamSize: Int,
    val mapName: String,
    val trainingOnly: Boolean = false
) {
    SOLO(
        id = "SOLO",
        label = "BATTLE ROYALE SOLO",
        shortDesc = "Todos contra todos • Online",
        maxPlayers = 8,
        teamSize = 1,
        mapName = "Ilha Solaris"
    ),
    DUO(
        id = "DUO",
        label = "DUPLA TÁTICA",
        shortDesc = "2 jogadores por equipe • Online",
        maxPlayers = 8,
        teamSize = 2,
        mapName = "Ilha Solaris"
    ),
    SQUAD(
        id = "SQUAD",
        label = "ESQUADRÃO 4X4",
        shortDesc = "Equipes táticas • Online",
        maxPlayers = 8,
        teamSize = 4,
        mapName = "Ilha Solaris"
    ),
    ARENA(
        id = "ARENA",
        label = "ARENA RÁPIDA",
        shortDesc = "Zona compacta • Online",
        maxPlayers = 6,
        teamSize = 1,
        mapName = "Porto Apex"
    ),
    TRAINING(
        id = "TRAINING",
        label = "TREINO 3D LOCAL",
        shortDesc = "Exploração solo, avião e alvos (sem bots falsos)",
        maxPlayers = 1,
        teamSize = 1,
        mapName = "Ilha Solaris",
        trainingOnly = true
    );

    companion object {
        fun fromId(raw: String): GameModeOption =
            entries.firstOrNull { it.id == raw } ?: SQUAD
    }
}

data class CharacterDef(
    val id: String,
    val name: String,
    val role: String,
    val perk: String,
    val primaryHex: String,
    val accentHex: String,
    val armorHex: String,
    val priceCoins: Int,
    val rarity: String
)

data class WeaponDef(
    val id: String,
    val name: String,
    val category: String,
    val damage: Int,
    val fireRateMs: Int,
    val magSize: Int,
    val reloadMs: Int,
    val range: Int,
    val spread: Double
)

data class ShopItemDef(
    val id: String,
    val name: String,
    val kind: String, // "CHARACTER" | "SKIN"
    val targetId: String,
    val priceCoins: Int,
    val priceGems: Int,
    val rarity: String,
    val swatchHex: String,
    val description: String
)

object GameCatalog {
    val characters = listOf(
        CharacterDef(
            id = "kaelen",
            name = "KAELEN",
            role = "Assalto Tático",
            perk = "+10% velocidade ao recarregar",
            primaryHex = "#1E293B",
            accentHex = "#F59E0B",
            armorHex = "#334155",
            priceCoins = 0,
            rarity = "ÉPICO"
        ),
        CharacterDef(
            id = "nyx",
            name = "NYX",
            role = "Reconhecimento",
            perk = "Passo silencioso e agilidade",
            primaryHex = "#17192B",
            accentHex = "#22D3EE",
            armorHex = "#2A3050",
            priceCoins = 1200,
            rarity = "LENDÁRIO"
        ),
        CharacterDef(
            id = "bravo",
            name = "VULCANO",
            role = "Vanguarda Pesada",
            perk = "Estabilidade extra no disparo",
            primaryHex = "#2D1E18",
            accentHex = "#FF6B1A",
            armorHex = "#4B3328",
            priceCoins = 1800,
            rarity = "ÉPICO"
        ),
        CharacterDef(
            id = "lyra",
            name = "LYRA",
            role = "Especialista Médica",
            perk = "Recuperação tática otimizada",
            primaryHex = "#142725",
            accentHex = "#10B981",
            armorHex = "#1E3F3B",
            priceCoins = 2200,
            rarity = "RARO"
        )
    )

    val weapons = listOf(
        WeaponDef(
            id = "ar_valkyrie",
            name = "VX-47 VALKYRIE",
            category = "Fuzil de Assalto",
            damage = 24,
            fireRateMs = 115,
            magSize = 30,
            reloadMs = 1650,
            range = 140,
            spread = 0.018
        ),
        WeaponDef(
            id = "smg_pulse",
            name = "K-9 PULSO",
            category = "Submetralhadora",
            damage = 17,
            fireRateMs = 78,
            magSize = 36,
            reloadMs = 1350,
            range = 85,
            spread = 0.032
        ),
        WeaponDef(
            id = "dmr_solaris",
            name = "S-12 SOLARIS",
            category = "Rifle de Precisão",
            damage = 46,
            fireRateMs = 420,
            magSize = 12,
            reloadMs = 1900,
            range = 200,
            spread = 0.005
        ),
        WeaponDef(
            id = "sg_titan",
            name = "T-8 TITÃ",
            category = "Escopeta",
            damage = 64,
            fireRateMs = 680,
            magSize = 8,
            reloadMs = 2100,
            range = 42,
            spread = 0.075
        )
    )

    val shopItems = listOf(
        ShopItemDef(
            id = "skin_default",
            name = "Aço Carbono",
            kind = "SKIN",
            targetId = "skin_default",
            priceCoins = 0,
            priceGems = 0,
            rarity = "PADRÃO",
            swatchHex = "#334155",
            description = "Acabamento fosco tático de fábrica."
        ),
        ShopItemDef(
            id = "skin_solar_amber",
            name = "Âmbar Solar",
            kind = "SKIN",
            targetId = "skin_solar_amber",
            priceCoins = 600,
            priceGems = 0,
            rarity = "RARO",
            swatchHex = "#F59E0B",
            description = "Pintura metálica dourada com detalhe térmico."
        ),
        ShopItemDef(
            id = "skin_cyber_cyan",
            name = "Pulso Ciano",
            kind = "SKIN",
            targetId = "skin_cyber_cyan",
            priceCoins = 950,
            priceGems = 0,
            rarity = "ÉPICO",
            swatchHex = "#22D3EE",
            description = "Edição holográfica de alta visibilidade."
        ),
        ShopItemDef(
            id = "skin_crimson_apex",
            name = "Fúria Rubra",
            kind = "SKIN",
            targetId = "skin_crimson_apex",
            priceCoins = 1400,
            priceGems = 0,
            rarity = "LENDÁRIO",
            swatchHex = "#EF4444",
            description = "Chassi esportivo de competição em vermelho vivo."
        ),
        ShopItemDef(
            id = "char_nyx",
            name = "Operadora NYX",
            kind = "CHARACTER",
            targetId = "nyx",
            priceCoins = 1200,
            priceGems = 0,
            rarity = "LENDÁRIO",
            swatchHex = "#22D3EE",
            description = "Traje de infiltração com visor ciano."
        ),
        ShopItemDef(
            id = "char_bravo",
            name = "Operador VULCANO",
            kind = "CHARACTER",
            targetId = "bravo",
            priceCoins = 1800,
            priceGems = 0,
            rarity = "ÉPICO",
            swatchHex = "#FF6B1A",
            description = "Armadura pesada com núcleo laranja."
        ),
        ShopItemDef(
            id = "char_lyra",
            name = "Operadora LYRA",
            kind = "CHARACTER",
            targetId = "lyra",
            priceCoins = 2200,
            priceGems = 0,
            rarity = "RARO",
            swatchHex = "#10B981",
            description = "Uniforme tático esmeralda de suporte."
        )
    )

    fun characterById(id: String): CharacterDef =
        characters.firstOrNull { it.id == id } ?: characters.first()

    fun weaponById(id: String): WeaponDef =
        weapons.firstOrNull { it.id == id } ?: weapons.first()

    fun skinHex(skinId: String): String = when (skinId) {
        "skin_solar_amber" -> "#F59E0B"
        "skin_cyber_cyan" -> "#22D3EE"
        "skin_crimson_apex" -> "#EF4444"
        else -> "#64748B"
    }

    fun skinName(skinId: String): String =
        shopItems.firstOrNull { it.kind == "SKIN" && it.targetId == skinId }?.name ?: "Aço Carbono"
}
