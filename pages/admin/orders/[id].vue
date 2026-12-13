<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })

const route = useRoute()
const { data, error } = await useFetch(`/api/admin/orders/${route.params.id}`)
const order = computed(() => data.value?.order)

useSeoMeta({ title: () => (order.value ? `${order.value.customerName} — Order` : 'Order') })

const steps = computed(() => {
  const o = order.value
  if (!o) return []
  const shipped = o.shippingState === 'shipped'
  return [
    { label: 'Paid', done: true, note: formatShortDate(o.createdAt) },
    {
      label: 'Shipped',
      done: shipped,
      note: shipped ? formatShortDate(o.shipments[0]!.shipDate) : o.shippingState === 'robert' ? 'Robert ships' : 'Not yet',
    },
  ]
})
</script>

<template>
  <div class="space-y-8">
    <NuxtLink to="/admin/orders" class="font-ui text-brown/70 hover:text-brown">← All orders</NuxtLink>

    <p v-if="error" class="font-body text-lg text-rust">
      {{ error.statusCode === 404 ? "That order couldn't be found." : "Sorry, this order couldn't load right now." }}
    </p>

    <template v-else-if="order">
      <header class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 class="font-heading text-3xl sm:text-4xl text-brown">{{ order.customerName }}</h1>
          <p class="font-ui text-brown/60 mt-1">
            Order #{{ order.shortId }} · {{ formatShortDate(order.createdAt) }} at {{ formatTime(order.createdAt) }}
          </p>
        </div>
        <AdminStatusBadge :state="order.shippingState" class="text-sm" />
      </header>

      <!-- Progress -->
      <ol class="flex items-center gap-3 font-ui">
        <template v-for="(step, i) in steps" :key="step.label">
          <li v-if="i > 0" aria-hidden="true" class="h-px flex-1 max-w-24" :class="step.done ? 'bg-sage' : 'bg-brown/20'" />
          <li class="flex items-center gap-2">
            <span
              class="w-7 h-7 rounded-full flex items-center justify-center text-sm border"
              :class="step.done ? 'bg-sage text-white border-sage' : 'bg-white text-brown/40 border-brown/20'"
            >{{ step.done ? '✓' : i + 1 }}</span>
            <span>
              <span class="block text-brown font-medium">{{ step.label }}</span>
              <span class="block text-sm text-brown/60">{{ step.note }}</span>
            </span>
          </li>
        </template>
      </ol>

      <!-- Tracking -->
      <section v-if="order.shipments.length" class="rounded-lg border border-sage/40 bg-sage/10 p-5 space-y-3">
        <h2 class="font-heading text-2xl text-brown">Tracking</h2>
        <div v-for="(s, i) in order.shipments" :key="i" class="flex flex-wrap items-center gap-x-4 gap-y-2 font-body text-lg">
          <span>Shipped {{ formatShortDate(s.shipDate) }} by {{ s.carrier }}</span>
          <span v-if="s.trackingNumber" class="font-ui text-sm text-brown/60 break-all">{{ s.trackingNumber }}</span>
          <a
            v-if="s.trackingUrl"
            :href="s.trackingUrl"
            target="_blank"
            rel="noopener"
            class="inline-block rounded-md bg-brown text-cream px-4 py-2 font-ui text-sm hover:bg-brown-light"
          >Track package</a>
        </div>
      </section>
      <p v-else-if="order.shippingState === 'waiting'" class="rounded-lg border border-rust/30 bg-rust/5 p-4 font-body text-lg">
        This order hasn't shipped yet. Tracking will show up here once it does.
      </p>
      <p v-else-if="order.shippingState === 'robert'" class="rounded-lg border border-dusty-blue/30 bg-dusty-blue/10 p-4 font-body text-lg">
        This is an original painting. Robert ships it himself, so there's no tracking here.
      </p>
      <p v-else-if="order.shippingState === 'unknown'" class="rounded-lg border border-brown/15 bg-white/60 p-4 font-body text-lg text-brown/70">
        Shipping info isn't available right now (ShipStation isn't responding).
      </p>

      <div class="grid gap-6 md:grid-cols-3">
        <!-- Items -->
        <section class="md:col-span-2 rounded-lg border border-brown/10 bg-white/60">
          <h2 class="font-heading text-2xl text-brown px-5 pt-4 pb-2">What they bought</h2>
          <ul class="divide-y divide-brown/10">
            <li v-for="item in order.items" :key="item.id" class="flex gap-4 px-5 py-4">
              <img v-if="item.image" :src="item.image" alt="" class="w-16 h-16 object-cover rounded shrink-0" />
              <div v-else class="w-16 h-16 bg-brown/10 rounded shrink-0" />
              <div class="flex-1 min-w-0">
                <p class="font-body text-lg text-brown">{{ item.title }}</p>
                <p v-if="item.detail" class="font-ui text-sm text-brown/60">{{ item.detail }}</p>
                <p v-if="item.quantity > 1" class="font-ui text-sm text-brown/60">Quantity: {{ item.quantity }}</p>
              </div>
              <p class="font-body text-lg tabular-nums">{{ formatMoney(item.price * item.quantity, { cents: true }) }}</p>
            </li>
          </ul>
          <dl class="border-t border-brown/10 px-5 py-4 space-y-1 font-ui text-brown/70">
            <div class="flex justify-between"><dt>Shipping</dt><dd class="tabular-nums">{{ order.shippingCharged ? formatMoney(order.shippingCharged, { cents: true }) : 'Free' }}</dd></div>
            <div v-if="order.tax" class="flex justify-between"><dt>Sales tax</dt><dd class="tabular-nums">{{ formatMoney(order.tax, { cents: true }) }}</dd></div>
            <div class="flex justify-between font-body text-xl text-brown pt-1"><dt>Total paid</dt><dd class="tabular-nums">{{ formatMoney(order.total, { cents: true }) }}</dd></div>
          </dl>
        </section>

        <!-- Customer -->
        <section class="rounded-lg border border-brown/10 bg-white/60 p-5 space-y-4">
          <h2 class="font-heading text-2xl text-brown">Customer</h2>
          <div v-if="order.email">
            <p class="font-ui text-sm text-brown/60">Email</p>
            <a :href="`mailto:${order.email}`" class="font-body text-lg text-brown underline underline-offset-4 break-all">{{ order.email }}</a>
          </div>
          <div v-if="order.address.length">
            <p class="font-ui text-sm text-brown/60">Shipping to</p>
            <p v-for="(line, i) in order.address" :key="i" class="font-body text-lg text-brown">{{ line }}</p>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>
