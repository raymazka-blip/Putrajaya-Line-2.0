package com.putrajayaline.transit.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.putrajayaline.transit.domain.ThemePreference

val PyGold = Color(0xFFF5B800)
val PyGoldDeep = Color(0xFFC99200)
val PySlate950 = Color(0xFF0B1120)
val PySlate900 = Color(0xFF0F172A)
val PySlate800 = Color(0xFF1E293B)
val PySlate100 = Color(0xFFF1F5F9)
val PySlate50 = Color(0xFFF8FAFC)
val PyGreen = Color(0xFF059669)
val PyRed = Color(0xFFDC2626)

private val LightColors = lightColorScheme(
    primary = PyGold,
    onPrimary = Color(0xFF111827),
    primaryContainer = Color(0xFFFFF3C4),
    onPrimaryContainer = Color(0xFF3F2E00),
    secondary = PySlate900,
    onSecondary = Color.White,
    background = PySlate50,
    onBackground = PySlate900,
    surface = Color.White,
    onSurface = PySlate900,
    surfaceVariant = PySlate100,
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFCBD5E1),
    error = PyRed
)

private val DarkColors = darkColorScheme(
    primary = PyGold,
    onPrimary = Color(0xFF111827),
    primaryContainer = Color(0xFF3B2F00),
    onPrimaryContainer = Color(0xFFFFE082),
    secondary = PySlate800,
    onSecondary = Color.White,
    background = PySlate950,
    onBackground = Color(0xFFF1F5F9),
    surface = PySlate900,
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = PySlate800,
    onSurfaceVariant = Color(0xFF94A3B8),
    outline = Color(0xFF334155),
    error = Color(0xFFF87171)
)

@Composable
fun PutrajayaLineTheme(
    preference: ThemePreference,
    content: @Composable () -> Unit
) {
    val dark = when (preference) {
        ThemePreference.LIGHT -> false
        ThemePreference.DARK -> true
        ThemePreference.SYSTEM -> isSystemInDarkTheme()
    }
    MaterialTheme(
        colorScheme = if (dark) DarkColors else LightColors,
        content = content
    )
}
