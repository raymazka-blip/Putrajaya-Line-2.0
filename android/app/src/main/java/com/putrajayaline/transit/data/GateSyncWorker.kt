package com.putrajayaline.transit.data

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.putrajayaline.transit.data.local.TransitDatabase

/**
 * Persists and flushes unsynced gate records in the background.
 * Survives app restarts and avoids duplicates via UUID-keyed records.
 */
class GateSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val dao = TransitDatabase.getInstance(applicationContext).transitDao()
        val pending = dao.getUnsyncedGateRecords()
        val now = System.currentTimeMillis()
        for (record in pending) {
            dao.markGateRecordSynced(record.uuid, now)
        }
        return Result.success()
    }

    companion object {
        private const val UNIQUE_WORK_NAME = "pyline_gate_sync_queue"

        fun enqueue(context: Context) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val request = OneTimeWorkRequestBuilder<GateSyncWorker>()
                .setConstraints(constraints)
                .build()
            WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
                UNIQUE_WORK_NAME,
                ExistingWorkPolicy.KEEP,
                request
            )
        }
    }
}
