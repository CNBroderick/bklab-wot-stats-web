<template>
  <svg viewBox="0 0 620 240" class="armor" aria-hidden="true">
    <defs>
      <pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse">
        <path d="M26 0H0V26" fill="none" stroke="#99afba" stroke-width=".7" opacity=".28" />
      </pattern>
      <g id="wheel" stroke="#98a5a9" fill="#293038">
        <circle r="24" />
        <circle r="20" fill="#3b454d" />
        <circle r="14" />
        <circle r="6" fill="#526169" />
        <circle r="10" stroke-width="3" stroke-dasharray="2 6" />
      </g>
    </defs>
    <rect width="620" height="240" fill="url(#grid)" />
    <g stroke="#d8ab55" fill="none" opacity=".45">
      <circle cx="390" cy="130" r="102" stroke-dasharray="2 5" stroke-width="5" />
      <circle cx="390" cy="130" r="94" />
      <path d="M390 5v230M260 130h270M80 218h495M94 211v14m468-14v14" />
    </g>
    <g stroke="#acb7bd" stroke-linejoin="round" fill="#303943">
      <path d="M212 140h330q26 2 12 25l-44 36H251l-54-36q-13-24 15-25z" fill="#171e25" stroke-width="5" />
      <path
        d="M212 140h330q26 2 12 25l-44 36H251l-54-36q-13-24 15-25z"
        fill="none"
        stroke="#505b61"
        stroke-width="6"
        stroke-dasharray="3 3"
      />
      <use href="#wheel" x="213" y="153" transform="translate(53 38) scale(.75)" />
      <use v-for="i in 6" :key="i" href="#wheel" :x="205 + 49 * i" y="174" />
      <use href="#wheel" x="540" y="154" transform="translate(135 38) scale(.75)" />
      <path d="m167 136 87-24h291l24 35H185z" />
      <path d="m169 136 86-24h290l9 13H275z" fill="#5c6971" />
      <path d="M192 137h362l-30 26H239z" fill="#465059" />
      <path
        d="M248 137v21m36-21v26m45-26v26m45-26v26m45-26v26m45-26v26m45-26v26M204 142h327"
        stroke="#212831"
        stroke-width="2"
      />
      <path d="M426 63 438 8m-8 59 26-46M341 63V48h32v10m-41 2h46v10M310 68V57h14v10" />
      <path d="m260 95 59-27 65-12 91 18 22 26-69 13H307z" fill="#505c64" />
      <path d="m264 96 88-22 107-4 38 30-69 13H308z" fill="#39434d" />
      <path d="m416 75 77 4 5 24-78-2zM343 74l-15 28m76-26-5 27" />
      <path d="M426 81h61m-60 6h61m-61 6h62M276 99l38-5" />
      <path d="m281 83-47-2-5 15 49 6 20-7z" fill="#626e74" />
      <path d="M239 84 42 69l-2 8 196 16zM32 66l44 3v12l-45-3zM137 74l29 2-2 13-29-3z" />
      <path d="m356 83 15 7 15-7v6l-15 8-15-8z" fill="#ebb94f" stroke="none" />
    </g>
  </svg>
</template>
