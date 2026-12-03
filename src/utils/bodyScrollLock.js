export function lockBodyScrollOnMobile() {
  if (!window.matchMedia("(max-width: 767px)").matches) return null;

  const body = document.body;
  const scrollY = window.scrollY;
  const previousStyles = {
    position: body.style.position,
    top: body.style.top,
    left: body.style.left,
    right: body.style.right,
    width: body.style.width,
  };
  let locked = true;

  body.style.position = "fixed";
  body.style.top = `-${scrollY}px`;
  body.style.left = "0";
  body.style.right = "0";
  body.style.width = "100%";

  return () => {
    if (!locked) return;
    locked = false;

    body.style.position = previousStyles.position;
    body.style.top = previousStyles.top;
    body.style.left = previousStyles.left;
    body.style.right = previousStyles.right;
    body.style.width = previousStyles.width;
    window.scrollTo({ top: scrollY, behavior: "instant" });
  };
}
