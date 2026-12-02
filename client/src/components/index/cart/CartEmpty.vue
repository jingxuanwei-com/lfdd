<template>
  <!-- 空态 -->
  <div class="column items-center justify-center empty-box">
    <q-icon name="shopping_cart" size="64px" color="grey-4" />
    <div class="text-h6 text-grey-7 q-mt-md">购物车是空的</div>
    <q-btn class="q-mt-md" color="primary" label="去点单" to="/" />
  </div>
</template>

<style scoped lang="scss">
.empty-box {
  flex: 1;
}
</style>
