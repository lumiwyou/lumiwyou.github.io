const sections = Array.from(document.querySelectorAll("main > .section"));
const nextSectionButton = document.querySelector(".next-section-button");
const nextSectionButtonLabel = nextSectionButton.querySelector(
    ".next-section-button__label"
);
const header = document.querySelector(".page-header");
const main = document.querySelector("main");
const mobileMenuToggle = document.querySelector(".mobile-menu-toggle");
const mobileMenu = document.querySelector(".mobile-menu");
const sectionLinks = Array.from(
    document.querySelectorAll(".section-minimap a")
);
const publicKeyDialog = document.querySelector(".public-key-dialog");
const publicKeyContent = document.querySelector("[data-public-key]");
const publicKeyStatus = document.querySelector("[data-public-key-status]");
const copyPublicKeyButton = document.querySelector("[data-public-key-copy]");
let publicKeyLoaded = false;
let scrollUpdateScheduled = false;

function setMobileMenuOpen(isOpen) {
    mobileMenu.classList.toggle("mobile-menu--open", isOpen);
    mobileMenuToggle.setAttribute("aria-expanded", String(isOpen));
    mobileMenuToggle.setAttribute(
        "aria-label",
        isOpen ? "Close menu" : "Open menu"
    );
}

mobileMenuToggle.addEventListener("click", () => {
    setMobileMenuOpen(!mobileMenu.classList.contains("mobile-menu--open"));
});

mobileMenu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMobileMenuOpen(false));
});

document.addEventListener("keydown", (event) => {
    if (
        event.key === "Escape" &&
        mobileMenu.classList.contains("mobile-menu--open")
    ) {
        setMobileMenuOpen(false);
        mobileMenuToggle.focus();
    }
});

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
    const sectionTop = window.matchMedia("(max-width: 768px)").matches
        ? main.getBoundingClientRect().top
        : header.getBoundingClientRect().bottom;
    let currentIndex = 0;

    sections.forEach((section, index) => {
        if (section.getBoundingClientRect().top <= sectionTop + 1) {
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
    scrollUpdateScheduled = false;
}

function scheduleScrollUpdate() {
    if (!scrollUpdateScheduled) {
        scrollUpdateScheduled = true;
        window.requestAnimationFrame(updateNextSectionButton);
    }
}

window.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
main.addEventListener("scroll", scheduleScrollUpdate, { passive: true });

window.addEventListener("resize", () => {
    updateNextSectionButton();
    if (window.innerWidth > 768) {
        setMobileMenuOpen(false);
    }
});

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
