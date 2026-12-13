<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Dashboard — Robert Duncan Fine Art' })

const { data: summary, error, refresh } = await useFetch('/api/admin/summary')
// Gmail can be slow or not connected yet — load it separately so it never
// holds up the sales numbers.
const { data: inbox, pending: inboxPending } = useLazyFetch('/api/admin/emails', { server: false })

const greeting = computed(() => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
})

const tiles = computed(() => {
  const t = summary.value?.totals
  if (!t) return []
  return [
    { label: 'Today', ...t.today },
    { label: 'This week', ...t.week },
    { label: 'This month', ...t.month },
  ]
})
</script>

<template>
  <div class="space-y-10">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h1 class="font-heading text-3xl sm:text-4xl text-brown">{{ greeting }}!</h1>
      <p v-if="summary" class="font-ui text-brown/60">{{ formatLongDate(summary.today) }}</p>
    </div>

    <div v-if="error" class="rounded-lg border border-rust/30 bg-rust/5 p-5 font-body text-lg">
      Sorry, the dashboard couldn't load right now.
      <button type="button" class="underline underline-offset-4 ml-1" @click="() => refresh()">Try again</button>
    </div>

    <template v-else-if="summary">
      <!-- Sales tiles -->
      <section aria-labelledby="sales-heading">
        <h2 id="sales-heading" class="sr-only">Sales</h2>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            v-for="tile in tiles"
            :key="tile.label"
            class="rounded-lg border border-brown/10 bg-white/60 px-5 py-5"
          >
            <p class="font-ui text-sm uppercase tracking-wider text-brown/60">{{ tile.label }}</p>
            <p class="font-heading text-4xl sm:text-5xl text-brown mt-1 tabular-nums">{{ formatMoney(tile.sales) }}</p>
            <p class="font-ui text-brown/70 mt-1">
              {{ tile.orders }} {{ tile.orders === 1 ? 'order' : 'orders' }}
            </p>
          </div>
        </div>
        <p class="font-ui text-xs text-brown/50 mt-2">Sales include shipping and leave out sales tax.</p>
      </section>

      <!-- 30-day chart -->
      <section class="rounded-lg border border-brown/10 bg-white/60 px-5 pt-5 pb-4">
        <h2 class="font-ui text-sm uppercase tracking-wider text-brown/60 mb-10">Sales each day, last 30 days</h2>
        <AdminSalesChart :days="summary.daily" />
      </section>

      <!-- Emails today -->
      <section aria-labelledby="email-heading">
        <h2 id="email-heading" class="font-heading text-2xl text-brown mb-3">
          Emails today
          <span v-if="inbox?.status === 'ok'" class="text-brown/50">({{ inbox.emails.length }})</span>
        </h2>
        <div class="rounded-lg border border-brown/10 bg-white/60">
          <p v-if="inboxPending" class="px-4 py-4 font-body text-brown/60 italic">Checking the inbox…</p>
          <p v-else-if="inbox?.status === 'not_connected'" class="px-4 py-4 font-body text-brown/60">
            Email isn't connected yet.
          </p>
          <p v-else-if="inbox?.status !== 'ok'" class="px-4 py-4 font-body text-brown/60">
            Couldn't check email right now. Try again in a few minutes.
          </p>
          <p v-else-if="!inbox.emails.length" class="px-4 py-4 font-body text-lg text-brown/60">
            No new emails today.
          </p>
          <ul v-else class="divide-y divide-brown/10">
            <li v-for="e in inbox.emails" :key="e.id">
              <a
                :href="e.gmailUrl"
                target="_blank"
                rel="noopener"
                class="flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-1 px-4 py-3.5 hover:bg-brown/[0.03]"
              >
                <span class="w-20 shrink-0 font-ui text-sm text-brown/60">{{ formatTime(e.receivedAt) }}</span>
                <span class="flex-1 min-w-0">
                  <span class="block font-body text-lg truncate" :class="e.unread ? 'font-semibold text-brown' : 'text-brown/80'">
                    {{ e.fromName }}
                    <span v-if="e.viaWebsiteForm" class="font-ui text-xs font-normal text-brown/50 ml-1">via website form</span>
                  </span>
                  <span class="block font-ui text-sm truncate" :class="e.unread ? 'text-brown' : 'text-brown/60'">{{ e.subject }}</span>
                </span>
                <span class="font-ui text-sm text-brown/70 underline underline-offset-4">Open</span>
              </a>
            </li>
          </ul>
        </div>
      </section>

      <!-- Needs attention -->
      <section v-if="summary.attention.length" aria-labelledby="attention-heading">
        <h2 id="attention-heading" class="font-heading text-2xl text-brown mb-3">Needs attention</h2>
        <ul class="space-y-2">
          <li v-for="(a, i) in summary.attention" :key="i">
            <NuxtLink
              :to="`/admin/orders/${a.orderId}`"
              class="flex items-start gap-3 rounded-lg border px-4 py-3 font-body text-lg hover:shadow-sm"
              :class="a.kind === 'late' ? 'border-rust/30 bg-rust/5' : 'border-dusty-blue/30 bg-dusty-blue/10'"
            >
              <span aria-hidden="true">{{ a.kind === 'late' ? '⏳' : '🖼' }}</span>
              <span>{{ a.text }}</span>
            </NuxtLink>
          </li>
        </ul>
      </section>

      <!-- Recent orders -->
      <section aria-labelledby="recent-heading">
        <div class="flex items-baseline justify-between mb-3">
          <h2 id="recent-heading" class="font-heading text-2xl text-brown">Recent orders</h2>
          <NuxtLink to="/admin/orders" class="font-ui text-brown/70 hover:text-brown underline underline-offset-4">See all</NuxtLink>
        </div>
        <AdminOrderList v-if="summary.recentOrders.length" :orders="summary.recentOrders" />
        <p v-else class="rounded-lg border border-brown/10 bg-white/60 px-4 py-4 font-body text-lg text-brown/60">
          No orders in the last 30 days.
        </p>
        <p v-if="!summary.shipStationConnected" class="font-ui text-xs text-brown/50 mt-2">
          Shipping status is unavailable right now (ShipStation isn't responding).
        </p>
      </section>
    </template>
  </div>
</template>
