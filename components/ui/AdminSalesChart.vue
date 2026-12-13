<script setup lang="ts">
/**
 * Daily sales bars for the dashboard. One series, so no legend — the heading
 * names it. Hover (or tap / keyboard focus) a bar to see that day's numbers.
 */
interface Day {
  date: string
  sales: number // cents
  orders: number
}

const props = defineProps<{ days: Day[] }>()

const max = computed(() => Math.max(...props.days.map((d) => d.sales), 1))
// Round the top gridline up to a friendly dollar figure.
const axisMax = computed(() => {
  const dollars = max.value / 100
  const step = dollars <= 100 ? 25 : dollars <= 500 ? 100 : dollars <= 2000 ? 250 : 1000
  return Math.ceil(dollars / step) * step * 100
})

const active = ref<number | null>(null)
const activeDay = computed(() => (active.value === null ? null : props.days[active.value]))
</script>

<template>
  <div>
    <div class="relative">
      <!-- Tooltip -->
      <div
        v-if="activeDay"
        class="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-10 rounded-md bg-brown text-cream px-3 py-2 font-ui text-sm shadow-lg whitespace-nowrap pointer-events-none"
        role="status"
      >
        <span class="font-medium">{{ formatShortDate(activeDay.date) }}</span> ·
        {{ formatMoney(activeDay.sales) }} ·
        {{ activeDay.orders }} {{ activeDay.orders === 1 ? 'order' : 'orders' }}
      </div>

      <div class="flex items-stretch gap-3">
        <!-- Y axis: just the top value and zero, kept quiet -->
        <div class="flex flex-col justify-between font-ui text-xs text-brown/50 tabular-nums text-right w-12 shrink-0 h-40">
          <span>{{ formatMoney(axisMax) }}</span>
          <span>$0</span>
        </div>

        <div class="relative flex-1 h-40 border-b border-brown/30" @mouseleave="active = null">
          <div class="absolute inset-x-0 top-0 border-t border-dashed border-brown/10" aria-hidden="true" />
          <div class="absolute inset-0 flex items-end gap-[2px]">
            <button
              v-for="(d, i) in days"
              :key="d.date"
              type="button"
              class="group relative flex-1 h-full flex items-end focus:outline-none"
              :aria-label="`${formatShortDate(d.date)}: ${formatMoney(d.sales)}, ${d.orders} orders`"
              @mouseenter="active = i"
              @focus="active = i"
              @blur="active = null"
              @click="active = active === i ? null : i"
            >
              <span
                class="block w-full rounded-t-[4px] transition-colors"
                :class="active === i ? 'bg-brown' : 'bg-sage group-focus-visible:bg-brown'"
                :style="{ height: d.sales > 0 ? `max(3px, ${(d.sales / axisMax) * 100}%)` : '0' }"
              />
            </button>
          </div>
        </div>
      </div>

      <div class="flex justify-between pl-[3.75rem] mt-2 font-ui text-xs text-brown/50">
        <span>{{ formatShortDate(days[0]?.date ?? '') }}</span>
        <span>Today</span>
      </div>
    </div>

    <!-- Same data as a table for screen readers -->
    <table class="sr-only">
      <caption>Sales per day, last {{ days.length }} days</caption>
      <thead><tr><th>Day</th><th>Sales</th><th>Orders</th></tr></thead>
      <tbody>
        <tr v-for="d in days" :key="d.date">
          <td>{{ formatShortDate(d.date) }}</td>
          <td>{{ formatMoney(d.sales) }}</td>
          <td>{{ d.orders }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
