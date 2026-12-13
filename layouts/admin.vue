<script setup lang="ts">
const supabase = useSupabaseClient()
const route = useRoute()

function isActive(to: string) {
  return to === '/admin' ? route.path === '/admin' : route.path.startsWith(to)
}

const links = [
  { label: 'Home', to: '/admin' },
  { label: 'Orders', to: '/admin/orders' },
]

useHead({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] })

async function signOut() {
  await supabase.auth.signOut()
  await navigateTo('/')
}
</script>

<template>
  <div class="min-h-screen bg-cream text-brown">
    <header class="border-b border-brown/10 bg-cream sticky top-0 z-40">
      <div class="max-w-5xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
        <NuxtLink to="/admin" class="font-heading text-xl sm:text-2xl text-brown">
          Robert Duncan Fine Art <span class="text-brown/50">· Dashboard</span>
        </NuxtLink>
        <nav class="flex items-center gap-1 font-ui text-sm">
          <NuxtLink
            v-for="link in links"
            :key="link.to"
            :to="link.to"
            :class="[
              'px-3 py-2 rounded-md hover:text-brown hover:bg-brown/5',
              isActive(link.to) ? 'text-brown bg-brown/10 font-medium' : 'text-brown/70',
            ]"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
      </div>
    </header>

    <main class="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <slot />
    </main>

    <footer class="max-w-5xl mx-auto px-4 sm:px-6 pb-10 flex gap-6 font-ui text-sm text-brown/60">
      <NuxtLink to="/" class="hover:text-brown underline underline-offset-4">Go to the website</NuxtLink>
      <button type="button" class="hover:text-brown underline underline-offset-4" @click="signOut">Sign out</button>
    </footer>
  </div>
</template>
