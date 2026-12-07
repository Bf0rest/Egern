// 美团外卖开屏广告脚本（Egern 原生格式）
// 逻辑参考 kokoryh/Script 与 your98k/Rule-Hub 美团外卖覆写：
//   loadInfo    -> data.startpicture / start_pictures / start_picture 置空
//   startpicture-> 同上，触发 App 清理本地开屏素材
//   openscreen  -> 同上
// 注意：外卖 API 多走 Shark/QUIC 隧道，wmapi 请求未必进 HTTP 引擎，
// 本脚本只有在隧道被封、API 回落 HTTP 时才会真正执行。

export default async function (ctx) {
  const url = ctx.request?.url || "";
  if (!url.includes("wmapi.meituan.com")) return;

  const emptyStartPicture = JSON.stringify({ ad: [], mk: [], birthdaymk: [] });

  if (url.includes("openscreen") || url.includes("startpicture")) {
    return {
      body: {
        code: 0,
        msg: "成功",
        data: {
          startpicture: [],
          start_pictures: [],
          start_picture: emptyStartPicture,
        },
      },
    };
  }

  if (url.includes("loadInfo")) {
    let obj;
    try {
      obj = await ctx.response.json();
    } catch (e) {
      return;
    }
    if (!obj || typeof obj !== "object" || !obj.data || typeof obj.data !== "object") return;
    let changed = false;
    if ("startpicture" in obj.data) { obj.data.startpicture = []; changed = true; }
    if ("start_pictures" in obj.data) { obj.data.start_pictures = []; changed = true; }
    if (typeof obj.data.start_picture === "string") {
      obj.data.start_picture = emptyStartPicture;
      changed = true;
    } else if (obj.data.start_picture && typeof obj.data.start_picture === "object") {
      obj.data.start_picture.ad = [];
      obj.data.start_picture.mk = [];
      obj.data.start_picture.birthdaymk = [];
      changed = true;
    }
    if (changed) return { body: obj };
  }
}
