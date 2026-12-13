<script setup lang="ts">
interface OrderSummary {
  id: string
  createdAt: string
  customerName: string
  total: number
  shippingState: string
  items: Array<{ title: string; quantity: number }>
}

defineProps<{ orders: OrderSummary[] }>()

function itemsLabel(items: OrderSummary['items']): string {
  if (!items.length) return ''
  const first = items[0]!.title
  const more = items.length - 1
  return more > 0 ? `${first} + ${more} more` : first
}
</script>

<template>
  <ul class="divide-y divide-brown/10 border border-brown/10 rounded-lg bg-white/50">
    <li v-for="o in orders" :key="o.id">
      <NuxtLink
        :to="`/admin/orders/${o.id}`"
        class="flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-1 px-4 py-3.5 hover:bg-brown/[0.03]"
      >
        <span class="w-16 shrink-0 font-ui text-sm text-brown/60">{{ formatShortDate(o.createdAt) }}</span>
        <span class="flex-1 min-w-0">
          <span class="block font-body text-lg text-brown truncate">{{ o.customerName }}</span>
          <span class="block font-ui text-sm text-brown/60 truncate">{{ itemsLabel(o.items) }}</span>
        </span>
        <span class="font-body text-lg text-brown tabular-nums">{{ formatMoney(o.total, { cents: true }) }}</span>
        <AdminStatusBadge :state="o.shippingState" class="sm:w-36 justify-center" />
      </NuxtLink>
    </li>
  </ul>
</template>
