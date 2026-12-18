<script lang="ts">
  // Fixed coordinates keep the same tree line during server rendering and hydration.
  const trees = Array.from({ length: 110 }, (_, i) => {
    const x = i * 6.7;
    return {
      x,
      y:
        Math.min(273, 176 + x * 0.48, 155 + (720 - x) * 0.47) +
        5 * Math.sin(i / 7),
      size: 6 + ((i * 37) % 17),
    };
  });
</script>

<svg class="alpine-scene" viewBox="0 0 720 284" fill="none" aria-hidden="true">
  <defs>
    <path
      id="fir"
      d="M0 0 -4 12 -2 11 -7 22 -4 21 -10 33 -2 32 -2 38 2 38 2 32 10 33 4 21 7 22 2 11 4 12Z"
    />
    <path
      id="cloud"
      d="M0 0q3-6 15-6Q20-19 37-15q19-32 39-2 19-5 25 9 20-1 26 8Z"
    />
  </defs>
  <circle class="sun" cx="439" cy="97" r="56" fill="#ffbd58" />
  <g class="night" fill="#ffefce">
    <path d="M449 39a40 40 0 1 0 35 60 45 45 0 0 1-35-60" />
    {#each Array(30) as _, i}<circle
        cx={(i * 277) % 715}
        cy={8 + ((i * 47) % 102)}
        r={i % 4 === 0 ? 2 : 1}
      />{/each}
  </g>
  <g class="clouds" fill="white">
    <use href="#cloud" transform="translate(-15 77) scale(1.2)" />
    <use href="#cloud" transform="translate(335 91) scale(.62)" />
    <use href="#cloud" transform="translate(521 66) scale(.8)" />
    <path d="M38 86h113l-65 3H31ZM467 72h111l-59 3ZM270 122l128-3 43 3Z" />
  </g>
  <g stroke="var(--ridge)" stroke-width="3" stroke-linecap="round">
    <path
      d="M308 47q8 0 11 6 3-8 12-9m10-15q5-1 9 4 3-6 9-7m-3 35q5 0 8 4 3-6 9-6"
    />
  </g>
  <!-- Snowfields and the shadow faces of the peaks -->
  <path
    fill="#a1c8ed"
    d="M0 150 85 99 109 110 176 82 300 137 346 107 368 123 385 114 418 129 485 88 505 98 560 81 639 132 720 96V230H0Z"
  />
  <path
    fill="#709ed6"
    d="M0 125 52 106 93 138 157 78 188 65 207 37 242 16 267 62 281 74 322 143 354 134 414 161 490 125 544 88 560 90 600 52 621 74 637 75 665 110 720 127V232H0Z"
  />
  <path
    fill="#3567aa"
    d="M242 16 263 59 283 74 322 143 357 134 416 163 303 183 249 117 224 106 234 85 228 70ZM600 52 623 75 637 75 672 116 720 127V177L640 155 595 111 604 94Z"
  />
  <path
    fill="#f9fdff"
    d="M104 128 157 78 188 65 207 37 242 16 228 50 201 84 213 53 183 83 176 81 141 111 161 87ZM242 16 267 62 281 74 312 126 278 90 263 84 270 96 252 78 250 56 240 46 231 72 218 70ZM162 146 224 85 210 110 222 105 185 134 191 120ZM448 150 544 88 560 90 600 52 587 82 601 75 575 114 581 87 550 117 554 103 530 108 509 126 527 104ZM600 52 621 74 637 75 665 110 637 89 630 92 609 76 619 100Z"
  />
  <path
    fill="#4278b8"
    d="M0 80 57 113 91 125 145 157 194 139 228 119 243 135 273 152 331 157 414 181 537 135 580 133 680 80 720 72V208H0Z"
  />
  <path
    fill="var(--ridge)"
    d="M0 122Q91 129 136 150T254 178L315 194H0ZM720 104Q633 118 570 149T433 186L386 197H720Z"
  />
  <path fill="#55b7cf" d="M0 190H720V284H0Z" />
  <path
    fill="#a6e0e7"
    d="M122 190H518L295 201 428 207 235 210 396 221 151 221ZM360 232H555L471 235 453 249 317 246 419 239Z"
  />
  <path
    stroke="#f4faff"
    stroke-width="2"
    d="M275 198h82m19 8h103m-151 6h55m-136 9h64m34 7h70m-71 11h47m10 14h29"
  />
  <path
    fill="#207e8d"
    d="M0 146 86 162 174 198 265 206 307 215H0ZM720 130 604 159 542 182 478 195 437 200H720Z"
  />
  <path
    fill="#144971"
    d="M0 159Q91 175 166 211L232 229 339 238H0ZM720 150Q596 155 562 182T396 223H720Z"
  />
  <!-- A little sailing boat -->
  <path fill="#fff" d="M359 193V221H344ZM362 199 374 221H362Z" />
  <path fill="#143654" d="M341 223H377L370 228H348Z" />
  <path
    fill="#18766d"
    d="M0 179 165 240 255 284H0ZM720 161 490 248 419 284H720Z"
  />
  <path
    fill="#12485c"
    d="M0 179Q187 264 247 270T411 267L540 249 720 161V284H0Z"
  />
  <g fill="#12485c">
    {#each trees as tree}<use
        href="#fir"
        transform={'translate(' +
          tree.x +
          ' ' +
          (tree.y - tree.size) +
          ') scale(' +
          tree.size / 34 +
          ')'}
      />{/each}
  </g>
  <path
    fill="#12485c"
    d="M0 175Q120 221 182 254L274 284H0ZM720 155Q622 197 531 247L400 284H720Z"
  />
  <path
    fill="#388478"
    d="M0 203Q100 213 183 250T394 284H0ZM720 187Q563 208 429 284H720Z"
  />
  <path
    fill="#102f4a"
    d="M0 219Q99 219 248 284H0ZM720 215Q605 229 501 284H720Z"
  />
  <g fill="#102f4a">
    {#each [[11, 137, 2.9], [42, 177, 2], [66, 197, 1.55], [112, 209, 1.45], [147, 234, 1], [591, 216, 1.45], [631, 198, 2], [676, 157, 2.6], [710, 114, 3.4]] as t}
      <use
        href="#fir"
        transform={'translate(' + t[0] + ' ' + t[1] + ') scale(' + t[2] + ')'}
      />
    {/each}
  </g>
  <!-- A Swiss cable car -->
  <g stroke="#142f49" stroke-width="3">
    <path d="M730 -3Q583 80 292 165L274 168" stroke-width="2" />
    <path d="M730 6Q582 88 302 167L278 173" stroke-width="1.3" />
    <path d="m269 167 17-4m-7 3-3 17m3-14 6 16" stroke-width="3" />
    <g transform="translate(510 104)">
      <path d="M-13-9 14-19M1-14 6-4 0 8V16" stroke-width="5" />
      <path
        d="M-29 26Q-27 14-17 14H17Q27 14 29 26L32 51Q32 62 21 63H-21Q-32 62-32 51Z"
        fill="#ff5142"
      />
      <path d="M-22 23H22L24 44H-24Z" fill="#16365a" />
      <path
        d="M-21 24H-11L-22 39ZM11 24H19L5 42H-3Z"
        fill="#8bd6ee"
        stroke="none"
      />
      <path d="M-8 22V45M8 22V45" stroke="#fb5641" />
      <path d="M0 48V59M-5.5 53.5H5.5" stroke="white" stroke-width="4" />
    </g>
  </g>
</svg>

<style>
  .alpine-scene {
    display: block;
    width: 100%;
    --ridge: #235899;
  }
  .night {
    display: none;
  }
  :global([data-theme='dark']) .alpine-scene {
    opacity: 0.82;
    --ridge: #24487c;
  }
  :global([data-theme='dark']) .night {
    display: block;
  }
  :global([data-theme='dark']) .sun {
    display: none;
  }
  :global([data-theme='dark']) .clouds {
    opacity: 0.14;
  }
</style>
