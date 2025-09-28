const express = require("express");
const bodyParser = require("body-parser");
const fetch = require("node-fetch"); // make sure you installed node-fetch@2
const app = express();
const PORT = process.env.PORT || 3000;

// Discord webhook & LTC wallet
const DISCORD_WEBHOOK = "https://discord.com/api/webhooks/...";
const LTC_ADDRESS = "LcUzubLnajpwjwi5htL5WQbh8NbCcDWsKB";

app.use(bodyParser.json());
app.use(express.static("public")); // folder with index.html

// Get LTC price in USD
async function getLTCPrice() {
  try {
    const resp = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=litecoin&vs_currencies=usd");
    const data = await resp.json();
    return data.litecoin.usd; // USD per LTC
  } catch (err) {
    console.error("Failed to fetch LTC price:", err);
    return 0;
  }
}

// Check LTC wallet for payments
async function checkLTCWallet(minAmount = 0) {
  try {
    const resp = await fetch(`https://sochain.com/api/v2/get_tx_received/LTC/${LTC_ADDRESS}`);
    const data = await resp.json();

    let totalReceived = 0;
    data.data.txs.forEach(tx => totalReceived += parseFloat(tx.value));

    return totalReceived >= minAmount;
  } catch (err) {
    console.error("LTC check failed:", err);
    return false;
  }
}

// Verify purchase endpoint
app.post("/verify", async (req, res) => {
  const { product, priceUSD, username } = req.body;

  // Get LTC equivalent
  const ltcPrice = await getLTCPrice();
  if (!ltcPrice) return res.json({ success: false, message: "Failed to get LTC price" });

  const requiredLTC = priceUSD / ltcPrice; // how much LTC to match the USD price

  const paid = await checkLTCWallet(requiredLTC);
  if (paid) {
    try {
      await fetch(DISCORD_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `💰 New Purchase!\n**Product:** ${product}\n**Price:** $${priceUSD}\n**Buyer:** ${username}`
        })
      });
      res.json({ success: true, message: "Purchase verified!" });
    } catch (err) {
      console.error("Discord webhook failed:", err);
      res.json({ success: false, message: "Error notifying webhook" });
    }
  } else {
    res.json({ success: false, message: `No payment detected for $${priceUSD}` });
  }
});

app.listen(PORT, () => console.log(`💸 LTC Payment API running on http://localhost:${PORT}`));
