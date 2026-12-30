package com.putrajayaline.transit

import android.app.Application
import com.putrajayaline.transit.data.RoomTransitRepository
import com.putrajayaline.transit.data.TransitRepository
import com.putrajayaline.transit.data.local.TransitDatabase

class TransitApplication : Application() {
    val repository: TransitRepository by lazy {
        RoomTransitRepository(
            context = this,
            db = TransitDatabase.getInstance(this)
        )
    }
}
