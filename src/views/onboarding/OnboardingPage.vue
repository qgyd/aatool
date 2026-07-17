<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useOnboarding } from '@/composables/useOnboarding'
import OnboardingWizard from '@/components/business/onboarding/OnboardingWizard.vue'

const router = useRouter()
const { needsOnboarding, checkOnboarding, completeOnboarding, skipOnboarding } = useOnboarding()
const loading = ref(true)

onMounted(async () => {
  await checkOnboarding()
  loading.value = false
  // 如果不需要引导，直接跳转到首页
  if (!needsOnboarding.value) {
    router.replace('/chat')
  }
})

async function handleComplete() {
  await completeOnboarding()
  router.replace('/chat')
}

async function handleSkip() {
  await skipOnboarding()
  router.replace('/chat')
}
</script>

<template>
  <div class="onboarding-page" v-loading="loading">
    <OnboardingWizard
      v-if="!loading && needsOnboarding"
      v-model="needsOnboarding"
      @complete="handleComplete"
      @skip="handleSkip"
    />
  </div>
</template>

<style lang="scss" scoped>
.onboarding-page {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
  background-color: var(--color-bg-secondary);
}
</style>
