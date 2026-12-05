// The site's navigation, shared by every page.
const PAGES = [
    ["index.html", "Start"],
    ["jailbreak.html", "Jailbreak"],
    ["install.html", "Install"],
    ["wallpaper.html", "Wallpapers"],
    ["sync.html", "Sync"],
    ["fonts.html", "Fonts & icons"],
    ["doctor.html", "Doctor"],
];
const nav = document.getElementById("nav");
if (nav) {
    const here = location.pathname.split("/").pop() || "index.html";
    const brand = document.createElement("a");
    brand.className = "brand";
    brand.href = "index.html";
    brand.textContent = "Inkhome for Kindle";
    nav.append(brand);
    for (const [href, label] of PAGES) {
        const a = document.createElement("a");
        a.href = href;
        a.textContent = label;
        if (href === here) a.setAttribute("aria-current", "page");
        nav.append(a);
    }
}
