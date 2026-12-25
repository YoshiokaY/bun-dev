(() => {
  // src/_assets/js/class/sample.ts
  class HogeScript {
    constructor() {
      const element = document.querySelector("body");
      if (element) {
        console.log("読み込み完了しました");
      }
    }
  }

  // src/_assets/js/app.js
  window.addEventListener("load", () => {
    new HogeScript;
  });
})();

//# debugId=00C90E374D6AB5B664756E2164756E21
//# sourceMappingURL=app.js.map
