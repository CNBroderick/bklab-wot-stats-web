<script setup lang="ts">
import { online } from '../../data/cloud'
</script>

<template>
  <div class="brand">
    <svg aria-hidden="true" viewBox="0 0 40 44" width="35" fill="currentColor">
      <path d="M1 3h38v24L20 42 1 27z" />
      <path fill="#16191e" d="M7 9h26v6H23v13l10-8v5L20 36 7 25v-5l10 8V15H7z" />
    </svg>
    <div>
      履迹<small>{{ online ? 'WOT STATS' : '离线版' }}</small>
    </div>
  </div>
</template>
