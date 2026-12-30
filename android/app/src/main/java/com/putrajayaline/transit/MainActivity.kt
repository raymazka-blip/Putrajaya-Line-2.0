package com.putrajayaline.transit

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.putrajayaline.transit.ui.MainScreen
import com.putrajayaline.transit.ui.TransitViewModel
import com.putrajayaline.transit.ui.theme.PutrajayaLineTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val repo = (application as TransitApplication).repository

        setContent {
            val vm: TransitViewModel = viewModel(factory = TransitViewModel.Factory(repo))
            val state by vm.uiState.collectAsStateWithLifecycle()

            PutrajayaLineTheme(preference = state.settings.theme) {
                MainScreen(state = state, vm = vm)
            }
        }
    }
}
