const sections = Array.from(document.querySelectorAll("main > .section"));
const nextSectionButton = document.querySelector(".next-section-button");
const nextSectionButtonLabel = nextSectionButton.querySelector(
    ".next-section-button__label"
);
const header = document.querySelector(".page-header");
const sectionControls = document.querySelector(".section-controls");
const pageFooter = document.querySelector(".page-footer");
const sectionLinks = Array.from(
    document.querySelectorAll(".section-minimap a")
);
const publicKeyDialog = document.querySelector(".public-key-dialog");
const publicKeyContent = document.querySelector("[data-public-key]");
const publicKeyStatus = document.querySelector("[data-public-key-status]");
const copyPublicKeyButton = document.querySelector("[data-public-key-copy]");
let publicKeyLoaded = false;
let scrollUpdateScheduled = false;

async function loadPublicKey() {
    publicKeyStatus.textContent = "";
    publicKeyContent.textContent = "Loading public key…";
    copyPublicKeyButton.disabled = true;

    try {
        const response = await fetch("keys/pubkey.asc");
        if (!response.ok) {
            throw new Error(`Request failed with status ${response.status}`);
        }

        publicKeyContent.textContent = await response.text();
        publicKeyLoaded = true;
        copyPublicKeyButton.disabled = false;
    } catch (error) {
        publicKeyContent.textContent = "Unable to load public key.";
        publicKeyStatus.textContent =
            "The public key could not be loaded. Close this window and try again.";
        console.error("Unable to load public key:", error);
    }
}

document.querySelector("[data-key-dialog-open]").addEventListener("click", (event) => {
    event.preventDefault();
    publicKeyDialog.showModal();
    if (!publicKeyLoaded) {
        loadPublicKey();
    }
});

document.querySelector("[data-key-dialog-close]").addEventListener("click", () => {
    publicKeyDialog.close();
});

publicKeyDialog.addEventListener("click", (event) => {
    if (event.target === publicKeyDialog) {
        publicKeyDialog.close();
    }
});

copyPublicKeyButton.addEventListener("click", async () => {
    if (!publicKeyLoaded) {
        return;
    }

    try {
        await navigator.clipboard.writeText(publicKeyContent.textContent);
        publicKeyStatus.textContent = "Public key copied to clipboard.";
    } catch (error) {
        publicKeyStatus.textContent =
            "Could not copy the key. Select and copy it from the code window.";
        console.error("Unable to copy public key:", error);
    }
});

function getCurrentSectionIndex() {
    const headerBottom = header.getBoundingClientRect().bottom;
    let currentIndex = 0;

    sections.forEach((section, index) => {
        if (section.getBoundingClientRect().top <= headerBottom + 1) {
            currentIndex = index;
        }
    });

    return currentIndex;
}

function updateNextSectionButton() {
    const currentIndex = getCurrentSectionIndex();
    const isLastSection = currentIndex >= sections.length - 1;
    nextSectionButtonLabel.textContent = isLastSection
        ? "Back to top"
        : "Next section";
    nextSectionButton.setAttribute(
        "aria-label",
        isLastSection ? "Back to top" : "Go to the next section"
    );
    nextSectionButton.classList.toggle(
        "next-section-button--top",
        isLastSection
    );
    sectionLinks.forEach((link, index) => {
        if (index === currentIndex) {
            link.setAttribute("aria-current", "location");
        } else {
            link.removeAttribute("aria-current");
        }
    });
    const controlsRect = sectionControls.getBoundingClientRect();
    const footerRect = pageFooter.getBoundingClientRect();
    const controlsOverlapFooter =
        window.matchMedia("(max-width: 768px)").matches &&
        controlsRect.top < footerRect.bottom &&
        controlsRect.bottom > footerRect.top;
    sectionControls.classList.toggle(
        "section-controls--footer-visible",
        controlsOverlapFooter
    );
    scrollUpdateScheduled = false;
}

window.addEventListener("scroll", () => {
    if (!scrollUpdateScheduled) {
        scrollUpdateScheduled = true;
        window.requestAnimationFrame(updateNextSectionButton);
    }
}, { passive: true });

window.addEventListener("resize", updateNextSectionButton);

nextSectionButton.addEventListener("click", () => {
    const currentIndex = getCurrentSectionIndex();
    const targetSection =
        currentIndex >= sections.length - 1
            ? sections[0]
            : sections[currentIndex + 1];
    targetSection?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        block: "start"
    });
});

updateNextSectionButton();
