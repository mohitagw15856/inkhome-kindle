// Compatibility checker. Only states what the KindleModding wiki states
// outright; everything firmware-specific beyond that is sent to their wizard,
// which is the authority and changes as new methods appear.

export const WIZARD = "https://kindlemodding.org/jailbreak-wizard.html";
export const LINKS = {
    lander: "https://kindlemodding.org/jailbreaking/",
    winterbreak: "https://kindlemodding.org/jailbreaking/WinterBreak/",
    adbreak: "https://kindlemodding.org/jailbreaking/AdBreak/",
    kual: "https://kindlemodding.org/jailbreaking/Legacy/post-jailbreak/installing-kual-mrpi/",
};

export const MODELS = [
    { id: "pw4", name: "Paperwhite 10th gen (2018), PW4", w: 1072, h: 1448, tested: true },
    { id: "pw5", name: "Paperwhite 11th gen (2021)", w: 1236, h: 1648 },
    { id: "pw6", name: "Paperwhite 12th gen (2024)", w: 1264, h: 1680 },
    { id: "kt4", name: "Kindle 10th gen (2019)", w: 600, h: 800 },
    { id: "kt5", name: "Kindle 11th gen (2022 / 2024)", w: 1072, h: 1448 },
    { id: "oasis", name: "Oasis 9th / 10th gen", w: 1264, h: 1680 },
    { id: "scribe", name: "Scribe", w: 1860, h: 2480 },
    { id: "other", name: "Another Kindle", w: 1072, h: 1448 },
];

export function parseVersion(text) {
    const m = /(\d+)\.(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\.(\d+))?/.exec(text || "");
    return m ? m.slice(1).map((n) => +(n || 0)) : null;
}
export function compare(a, b) {
    for (let i = 0; i < 5; i++) {
        if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0) ? -1 : 1;
    }
    return 0;
}

/** Returns {level, title, points[], links[]} for a firmware + account state. */
export function check({ firmware, registered, ads, model }) {
    const v = parseVersion(firmware);
    const always = "Keep airplane mode on until you are jailbroken. An automatic update can remove the option for good, and a Kindle cannot be downgraded without a jailbreak.";
    if (!v || v[0] !== 5) {
        return {
            level: "warn", title: "Enter the firmware version from your Kindle",
            points: ["On the Kindle: the three dots, Settings, Device options, Device info. It looks like 5.16.2.1.1.", always],
            links: [["KindleModding jailbreak wizard", WIZARD]],
        };
    }
    const points = [], links = [];
    let level, title;
    if (compare(v, [5, 18, 1]) < 0) {
        level = "ok";
        title = `Firmware ${firmware}: WinterBreak applies`;
        points.push(
            "KindleModding states that WinterBreak stops working at firmware 5.18.1; yours is older, so it is the method to use.",
            "It installs by copying files to the Kindle over USB and opening the Kindle Store once. It includes the hotfix Inkhome needs, and blocks updates afterwards.",
        );
        links.push(["WinterBreak guide", LINKS.winterbreak]);
    } else if (registered === "yes" && ads === "yes") {
        level = "warn";
        title = `Firmware ${firmware}: WinterBreak is closed, AdBreak may work`;
        points.push(
            "WinterBreak does not work on 5.18.1 or later.",
            "AdBreak needs exactly what you have: a Kindle registered to an Amazon account that shows lock-screen ads. Whether your exact firmware is covered is decided by the wizard.",
            "Do not pay to remove the ads before jailbreaking; AdBreak depends on them.",
        );
        links.push(["AdBreak guide", LINKS.adbreak]);
    } else {
        level = "bad";
        title = `Firmware ${firmware}: check the wizard before doing anything`;
        points.push(
            "WinterBreak does not work on 5.18.1 or later.",
            ads === "yes" ? "AdBreak needs a Kindle that can be registered to Amazon." : "AdBreak needs lock-screen ads, which your Kindle does not show (or you are not sure).",
            "KindleModding lists further methods (SpringBreak, Sanctuary and others) that each cover specific firmware. The wizard tells you whether one fits; if none does, wait with airplane mode on.",
        );
    }
    if (model && !model.tested) points.push(`Inkhome is built and laid out for the Paperwhite 10th gen. On the ${model.name} it should run, but nobody has checked it yet.`);
    points.push(always);
    links.push(["Confirm with the KindleModding wizard", WIZARD], ["Read this first: jailbreaking overview", LINKS.lander]);
    return { level, title, points, links };
}
