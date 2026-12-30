package com.putrajayaline.transit.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        TransitCardEntity::class,
        QrTicketEntity::class,
        WalletTransactionEntity::class,
        TripEntity::class,
        GateRecordEntity::class,
        BlockedCardEntity::class,
        OperationsSampleEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class TransitDatabase : RoomDatabase() {
    abstract fun transitDao(): TransitDao

    companion object {
        @Volatile
        private var INSTANCE: TransitDatabase? = null

        fun getInstance(context: Context): TransitDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    TransitDatabase::class.java,
                    "putrajaya_line_transit.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
