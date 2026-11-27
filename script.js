const apiUrl = "https://open.er-api.com/v6/latest/USD";
const converter = document.getElementById("converter");
const amount = document.getElementById("amount");
const amountCurrency = document.getElementById("amountCurrency");
const amountError = document.getElementById("amountError");
const fromCurrency = document.getElementById("fromCurrency");
const toCurrency = document.getElementById("toCurrency");
const swapCurrencies = document.getElementById("swapCurrencies");
const convertButton = document.getElementById("convertButton");
const convertLabel = document.getElementById("convertLabel");
const resultMessage = document.getElementById("resultMessage");
const resultSource = document.getElementById("resultSource");
const resultAmount = document.getElementById("resultAmount");
const resultDetails = document.getElementById("resultDetails");
const resultRate = document.getElementById("resultRate");
const rateUpdated = document.getElementById("rateUpdated");

const currencyNames = new Intl.DisplayNames("en", { type: "currency" });
const rateFormat = new Intl.NumberFormat("en", { maximumSignificantDigits: 6 });
const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
let rates;

function formatAmount(value, currency) {
    const { maximumFractionDigits } = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions();
    return new Intl.NumberFormat("en", {
        minimumFractionDigits: maximumFractionDigits,
        maximumFractionDigits: value > 0 && value < 10 ** -maximumFractionDigits
            ? Math.max(maximumFractionDigits, Math.min(20, 2 - Math.floor(Math.log10(value))))
            : maximumFractionDigits,
    }).format(value);
}

function populateCurrencies(select, codes, preferred) {
    const selection = select.value;
    select.replaceChildren(...codes.map((code) => new Option(`${code} — ${currencyNames.of(code)}`, code)));
    select.value = codes.includes(selection) ? selection : preferred;
}

function showMessage(message) {
    resultSource.hidden = true;
    resultAmount.hidden = true;
    resultDetails.hidden = true;
    resultMessage.textContent = message;
    resultMessage.hidden = false;
}

function setAmountError(message = "") {
    amountError.textContent = message;
    amountError.hidden = !message;
    if (message) {
        amount.setAttribute("aria-invalid", "true");
        amount.focus();
    } else {
        amount.removeAttribute("aria-invalid");
    }
}

function renderConversion(focusOnError = false) {
    const from = fromCurrency.value;
    const to = toCurrency.value;
    const value = amount.valueAsNumber;
    amountCurrency.textContent = from;

    if (!Number.isFinite(value) || value < 0) {
        showMessage("Enter an amount to see your conversion.");
        if (focusOnError) setAmountError("Enter a number of 0 or more.");
        return;
    }

    const rate = rates[to] / rates[from];
    const converted = value * rate;
    if (!Number.isFinite(converted)) {
        showMessage("Try a smaller amount to see your conversion.");
        if (focusOnError) setAmountError("This amount is too large to convert.");
        return;
    }

    setAmountError();
    resultSource.textContent = `${formatAmount(value, from)} ${from} =`;
    const currency = document.createElement("span");
    currency.className = "result-currency";
    currency.textContent = to;
    resultAmount.replaceChildren(`${formatAmount(converted, to)} `, currency);
    resultRate.textContent = `1 ${from} = ${rateFormat.format(rate)} ${to}`;
    resultMessage.hidden = true;
    resultSource.hidden = false;
    resultAmount.hidden = false;
    resultDetails.hidden = false;
}

async function loadRates() {
    convertButton.disabled = true;
    convertLabel.textContent = "Loading rates…";
    showMessage("Loading exchange rates…");

    try {
        const response = await fetch(apiUrl, { signal: AbortSignal.timeout(10000) });
        if (!response.ok) throw new Error("Rate request failed");

        const data = await response.json();
        const availableRates = Object.fromEntries(Object.entries(data.rates ?? {}).filter(([code, rate]) =>
            /^[A-Z]{3}$/.test(code) && Number.isFinite(rate) && rate > 0
        ));
        const codes = Object.keys(availableRates).sort();
        if (data.result !== "success" || data.base_code !== "USD" || !availableRates.USD || codes.length < 2) {
            throw new Error("Invalid currency data");
        }

        populateCurrencies(fromCurrency, codes, "USD");
        populateCurrencies(toCurrency, codes, codes.find((code) => code !== "USD"));
        const updated = new Date(data.time_last_update_unix * 1000);
        rateUpdated.textContent = Number.isFinite(updated.getTime()) ? `Updated ${dateFormat.format(updated)} (UTC)` : "";
        rates = availableRates;
        fromCurrency.disabled = false;
        toCurrency.disabled = false;
        swapCurrencies.disabled = false;
        convertLabel.textContent = "Convert currency";
        renderConversion();
    } catch {
        convertLabel.textContent = "Retry loading rates";
        showMessage("Couldn’t load exchange rates. Check your connection and try again.");
    } finally {
        convertButton.disabled = false;
    }
}

converter.addEventListener("submit", (event) => {
    event.preventDefault();
    if (convertButton.disabled) return;
    if (rates) renderConversion(true);
    else loadRates();
});

amount.addEventListener("input", () => setAmountError());
fromCurrency.addEventListener("change", () => renderConversion());
toCurrency.addEventListener("change", () => renderConversion());
swapCurrencies.addEventListener("click", () => {
    [fromCurrency.value, toCurrency.value] = [toCurrency.value, fromCurrency.value];
    renderConversion();
});

loadRates();