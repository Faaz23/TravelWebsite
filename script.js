// Legacy static site compatibility. Live flight lookup has been disabled on
// this branch: no third-party credential belongs in browser JavaScript.
document.addEventListener("DOMContentLoaded", () => {
    const menu = document.querySelector(".hamburger");
    const nav = document.querySelector(".mobile-nav");
    menu?.addEventListener("click", event => {
        event.stopPropagation();
        menu.classList.toggle("is-active");
        nav?.classList.toggle("is-active");
    });
    document.getElementById("submit")?.addEventListener("click", () => {
        const results = document.getElementById("results");
        if (results) results.textContent = "Live flight search is disabled in this demo. Run the new Travelite application to calculate a sample itinerary.";
    });
    const form = document.getElementById("bookingForm");
    form?.addEventListener("submit", event => {
        event.preventDefault();
        const fields = {"destination":"destination", "check-in":"checkIn", "check-out":"checkOut", "num-guests":"numGuests"};
        const values = Object.fromEntries(Object.keys(fields).map(id => [id, document.getElementById(id).value]));
        if (values["check-out"] <= values["check-in"] || !Number.isInteger(Number(values["num-guests"])) || Number(values["num-guests"]) < 1) {
            alert("Enter valid dates and at least one guest."); return;
        }
        for (const [id, key] of Object.entries(fields)) {
            localStorage.setItem(key, values[id]);
            document.getElementById("confirmed-"+id).textContent = values[id];
        }
        form.style.display = "none";
        const confirmation = document.getElementById("bookingConfirmation");
        confirmation.querySelector("h2").textContent = "Demo booking saved (no real reservation)";
        confirmation.style.display = "block";
    });
});
