package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val LbrColorScheme = darkColorScheme(
    primary = AmberGold,
    onPrimary = ObsidianDeep,
    primaryContainer = MoltenOrange,
    onPrimaryContainer = TextPrimary,
    secondary = CyberCyan,
    onSecondary = ObsidianDeep,
    secondaryContainer = SlateElevated,
    onSecondaryContainer = TextPrimary,
    tertiary = EmeraldReady,
    background = ObsidianDeep,
    onBackground = TextPrimary,
    surface = CarbonBase,
    onSurface = TextPrimary,
    surfaceVariant = SlateSurface,
    onSurfaceVariant = TextSecondary,
    outline = BorderSubtle,
    error = CrimsonAlert,
    onError = TextPrimary
)

private val LbrShapes = Shapes(
    small = RoundedCornerShape(4.dp),
    medium = RoundedCornerShape(8.dp),
    large = RoundedCornerShape(12.dp)
)

@Composable
fun LastBattleRoyaleTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LbrColorScheme,
        typography = LbrTypography,
        shapes = LbrShapes,
        content = content
    )
}
