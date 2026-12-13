<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Orders — Dashboard' })

const route = useRoute()
const search = ref(String(route.query.q ?? ''))
const q = ref(search.value)

// Search as they type, after a short pause.
let timer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    q.value = value.trim()
    navigateTo({ query: q.value ? { q: q.value } : {} }, { replace: true })
  }, 350)
})

const { data, pending, error } = await useFetch('/api/admin/orders', { query: { q } })
</script>

<template>
  <div class="space-y-6">
    <h1 class="font-heading text-3xl sm:text-4xl text-brown">Orders</h1>

    <label class="block">
      <span class="sr-only">Search orders</span>
      <input
        v-model="search"
        type="search"
        placeholder="Search by customer name or email…"
        class="w-full rounded-lg border border-brown/20 bg-white px-4 py-3 font-body text-lg text-brown placeholder:text-brown/40 focus:outline-none focus:ring-2 focus:ring-brown/30"
      />
    </label>

    <p v-if="error" class="font-body text-lg text-rust">Sorry, orders couldn't load right now.</p>
    <template v-else-if="data">
      <AdminOrderList v-if="data.orders.length" :orders="data.orders" :class="{ 'opacity-60': pending }" />
      <p v-else class="rounded-lg border border-brown/10 bg-white/60 px-4 py-4 font-body text-lg text-brown/60">
        {{ q ? `No orders found for "${q}".` : 'No orders yet.' }}
      </p>
      <p v-if="data.orders.length === 50" class="font-ui text-sm text-brown/50">
        Showing the 50 most recent. Search by name to find older orders.
      </p>
    </template>
  </div>
</template>
