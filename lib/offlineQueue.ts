import type { OfflineQueueItem } from '@/lib/types'
import { createClient } from '@/lib/supabase/client'

const QUEUE_KEY = 'knock-knock-offline-queue'
const MAX_RETRIES = 5

export class OfflineQueue {
  private queue: OfflineQueueItem[] = []
  private syncing = false

  constructor() {
    if (typeof window !== 'undefined') {
      this.loadQueue()
      this.setupOnlineListener()
    }
  }

  private loadQueue(): void {
    try {
      const stored = localStorage.getItem(QUEUE_KEY)
      if (stored) {
        this.queue = JSON.parse(stored)
      }
    } catch (error) {
      console.error('Failed to load offline queue:', error)
      this.queue = []
    }
  }

  private saveQueue(): void {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(this.queue))
    } catch (error) {
      console.error('Failed to save offline queue:', error)
    }
  }

  private setupOnlineListener(): void {
    window.addEventListener('online', () => {
      this.syncQueue()
    })

    // Also try to sync on page load if online
    if (navigator.onLine) {
      setTimeout(() => this.syncQueue(), 1000)
    }
  }

  addKick(kick: Omit<OfflineQueueItem, 'synced' | 'retryCount' | 'createdAt'>): void {
    const item: OfflineQueueItem = {
      ...kick,
      synced: false,
      retryCount: 0,
      createdAt: new Date().toISOString(),
    }
    
    this.queue.push(item)
    this.saveQueue()

    // Try to sync immediately if online
    if (navigator.onLine && !this.syncing) {
      this.syncQueue()
    }
  }

  async syncQueue(): Promise<{ success: boolean; syncedCount: number; failedCount: number }> {
    if (this.syncing || this.queue.length === 0) {
      return { success: true, syncedCount: 0, failedCount: 0 }
    }

    this.syncing = true
    const supabase = createClient()
    let syncedCount = 0
    let failedCount = 0

    try {
      // Get unsync items
      const unsyncedItems = this.queue.filter(item => !item.synced && item.retryCount < MAX_RETRIES)

      if (unsyncedItems.length === 0) {
        // Clean up synced items
        this.queue = this.queue.filter(item => !item.synced)
        this.saveQueue()
        return { success: true, syncedCount: 0, failedCount: 0 }
      }

      // Prepare kicks for batch insert
      const kicksToInsert = unsyncedItems.map(item => ({
        id: item.id,
        user_id: item.user_id,
        occurred_at: item.occurred_at,
        is_manual: item.is_manual,
        activity_state: item.activity_state ?? 'resting',
      }))

      // Check if user is authenticated
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        console.error('User not authenticated - cannot sync kicks')
        return { success: false, syncedCount: 0, failedCount: unsyncedItems.length }
      }

      // Batch insert
      const { data, error } = await supabase
        .from('kicks')
        .upsert(kicksToInsert, { onConflict: 'id', ignoreDuplicates: true })

      if (error) {
        console.error('Sync error:', error)
        console.error('Error details:', JSON.stringify(error, null, 2))
        console.error('Attempted to sync kicks:', kicksToInsert)
        // Increment retry count
        unsyncedItems.forEach(item => {
          const queueItem = this.queue.find(q => q.id === item.id)
          if (queueItem) {
            queueItem.retryCount++
          }
        })
        failedCount = unsyncedItems.length
      } else {
        // Mark as synced
        unsyncedItems.forEach(item => {
          const queueItem = this.queue.find(q => q.id === item.id)
          if (queueItem) {
            queueItem.synced = true
          }
        })
        syncedCount = unsyncedItems.length

        // Remove synced items from queue
        this.queue = this.queue.filter(item => !item.synced)
      }

      this.saveQueue()
    } catch (error) {
      console.error('Sync queue error:', error)
      failedCount = this.queue.filter(item => !item.synced).length
    } finally {
      this.syncing = false
    }

    return { success: failedCount === 0, syncedCount, failedCount }
  }

  getPendingCount(): number {
    return this.queue.filter(item => !item.synced).length
  }

  isSyncing(): boolean {
    return this.syncing
  }

  clearQueue(): void {
    this.queue = []
    this.saveQueue()
  }
}

// Singleton instance
let queueInstance: OfflineQueue | null = null

export function getOfflineQueue(): OfflineQueue {
  if (typeof window === 'undefined') {
    // Return a dummy queue for server-side rendering
    const dummyQueue = {
      addKick: () => {},
      syncQueue: async () => ({ success: true, syncedCount: 0, failedCount: 0 }),
      getPendingCount: () => 0,
      isSyncing: () => false,
      clearQueue: () => {},
    }
    return dummyQueue as unknown as OfflineQueue
  }

  if (!queueInstance) {
    queueInstance = new OfflineQueue()
  }
  return queueInstance
}

