package com.putrajayaline.transit.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface TransitDao {
    // Cards
    @Query("SELECT * FROM cards ORDER BY createdAtMs DESC")
    fun observeCards(): Flow<List<TransitCardEntity>>

    @Query("SELECT * FROM cards WHERE uid = :uid LIMIT 1")
    suspend fun getCardByUid(uid: String): TransitCardEntity?

    @Query("SELECT * FROM cards WHERE id = :id LIMIT 1")
    suspend fun getCardById(id: String): TransitCardEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCard(card: TransitCardEntity)

    // Tickets
    @Query("SELECT * FROM qr_tickets ORDER BY issuedAtMs DESC")
    fun observeTickets(): Flow<List<QrTicketEntity>>

    @Query("SELECT * FROM qr_tickets WHERE id = :id LIMIT 1")
    suspend fun getTicketById(id: String): QrTicketEntity?

    @Query("SELECT * FROM qr_tickets WHERE transactionUuid = :txUuid LIMIT 1")
    suspend fun getTicketByTxUuid(txUuid: String): QrTicketEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertTicket(ticket: QrTicketEntity)

    // Transactions (IGNORE guarantees UUID idempotency)
    @Query("SELECT * FROM wallet_transactions ORDER BY createdAtMs DESC")
    fun observeTransactions(): Flow<List<WalletTransactionEntity>>

    @Query("SELECT EXISTS(SELECT 1 FROM wallet_transactions WHERE uuid = :uuid)")
    suspend fun hasTransaction(uuid: String): Boolean

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertTransaction(tx: WalletTransactionEntity): Long

    // Trips
    @Query("SELECT * FROM trips ORDER BY completedAtMs DESC")
    fun observeTrips(): Flow<List<TripEntity>>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertTrip(trip: TripEntity)

    // Gate Records & Sync Outbox
    @Query("SELECT * FROM gate_records ORDER BY createdAtMs DESC")
    fun observeGateRecords(): Flow<List<GateRecordEntity>>

    @Query("SELECT EXISTS(SELECT 1 FROM gate_records WHERE uuid = :uuid)")
    suspend fun hasGateRecord(uuid: String): Boolean

    @Query("SELECT * FROM gate_records WHERE synced = 0 ORDER BY createdAtMs ASC")
    suspend fun getUnsyncedGateRecords(): List<GateRecordEntity>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertGateRecord(record: GateRecordEntity): Long

    @Query("UPDATE gate_records SET synced = 1, syncedAtMs = :syncedAtMs WHERE uuid = :uuid")
    suspend fun markGateRecordSynced(uuid: String, syncedAtMs: Long)

    // Blocked Cards
    @Query("SELECT uid FROM blocked_cards")
    fun observeBlockedUids(): Flow<List<String>>

    @Query("SELECT uid FROM blocked_cards")
    suspend fun getBlockedUids(): List<String>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertBlockedCard(entity: BlockedCardEntity)

    @Query("DELETE FROM blocked_cards WHERE uid = :uid")
    suspend fun removeBlockedCard(uid: String)

    // Separate seeded operations sample table
    @Query("SELECT * FROM operations_sample ORDER BY dateKey ASC, stationCode ASC")
    fun observeSampleOperations(): Flow<List<OperationsSampleEntity>>

    @Query("SELECT COUNT(*) FROM operations_sample")
    suspend fun sampleOperationsCount(): Int

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insertSampleOperations(items: List<OperationsSampleEntity>)
}
