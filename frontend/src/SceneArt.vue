<!-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 -->
<template>
  <svg
    viewBox="0 0 360 202"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    fill="none"
  >
    <path fill="#d9e9fa" d="m0 168 68-17 170-10 122 20v41H0z" />
    <path
      d="M1 166h358M25 202l84-30h125l90 30m-271 0 71-24h92l65 24"
      stroke="#9cbbd8"
      stroke-width="2"
    />
    <g fill="#cbdef1">
      <path
        d="M0 156v-52h24V68h18v41h46v49m175 0V86h23V63h21v47h15V80h24v28h14v50"
      />
    </g>
    <g
      v-for="(b, i) in [
        [36, 66, 74, 89],
        [101, 18, 96, 139],
        [202, 48, 88, 108],
      ]"
      :key="i"
      :transform="'translate(' + b[0] + ' ' + b[1] + ')'"
    >
      <rect :width="b[2]" :height="b[3]" fill="#f7fbff" stroke="#9bbbd9" />
      <path
        :d="'M' + b[2] + ' 0 l20 9v' + (b[3] - 9) + 'h-20z'"
        fill="#719bc5"
      />
      <g v-for="j in Math.floor((b[3] - 10) / 14)" :key="j">
        <rect
          x="6"
          :y="j * 14 - 6"
          :width="b[2] - 12"
          height="9"
          fill="#9fc6ea"
        />
        <path
          :d="'M7 ' + (j * 14 - 5) + 'h' + (b[2] - 14)"
          stroke="#5388bc"
          stroke-width="2"
        />
        <path
          :d="'M' + (b[2] + 2) + ' ' + (j * 14 - 2) + 'l16 5'"
          stroke="#356491"
          stroke-width="6"
        />
      </g>
      <path
        v-for="k in 4"
        :key="k"
        :d="'M' + (b[2] * k) / 5 + ' 4v' + (b[3] - 6)"
        stroke="#fff"
        stroke-width="3"
      />
    </g>
    <path d="M97 162v-39h153v39" fill="#fcfdff" stroke="#93b4d3" />
    <path d="M104 162v-26h141v26" fill="#547ea7" />
    <path d="M137 162v-23h66v23" fill="#203f60" />
    <path d="M149 162v-21h39v21m-19-20v20" stroke="#8ac0e9" stroke-width="3" />
    <path d="M90 128h167" stroke="#0064c8" stroke-width="8" />
    <g v-for="(x, k) in [18, 48, 77, 271, 307, 336]" :key="x">
      <ellipse :cx="x" cy="163" rx="16" ry="3" fill="#98bbcd" />
      <rect :x="x - 2" y="139" width="4" height="23" fill="#2d636d" />
      <ellipse
        :cx="x"
        :cy="132 + (k % 2) * 6"
        rx="12"
        :ry="21 - (k % 2) * 4"
        :fill="k % 2 ? '#6da697' : '#38877c'"
      />
    </g>
    <path d="M95 165h155m-142 5h126" stroke="#88a7bf" stroke-width="3" />
  </svg>
</template>
