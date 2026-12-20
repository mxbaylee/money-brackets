import { datasets } from "./data.ts";
import "./style.css";
const notice = document.getElementById("loading")!;
Promise.all([datasets(), import("./app.js")])
  .then(([data, app]) => {
    app.start(data);
    notice.remove();
    document.querySelector<HTMLElement>(".wrap")!.inert = false;
  })
  .catch(() => {
    notice.textContent =
      "We couldn’t load the comparison tables. Check your connection and reload.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Reload";
    retry.className = "key go";
    retry.onclick = () => location.reload();
    notice.append(retry);
  });
