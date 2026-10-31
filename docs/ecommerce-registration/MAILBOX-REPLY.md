# info@kbstylish.com.np — mailbox options + WhatsApp draft (2026-10-31)

Current state: kbstylish.com.np has **no MX record**, so info@ receives nothing today.
DNS is on Vercel, so whichever option is chosen, we add the MX/TXT records there.

| Option | Price | Notes |
|---|---|---|
| **Google Workspace Business Starter** (recommended) | **USD 7/user/month on an annual plan** (USD 8.40 month-to-month) at Google's list price; ~USD 84/yr for one user. Nepal resellers quote about NPR 300–400/user/month, but their figures don't agree with each other. | Gmail interface, 30 GB, Meet, Drive. One user (info@) is enough; aliases such as support@ and orders@ are free. |
| Zoho Mail Forever Free | Free, up to 5 users, 5 GB each | Web and mobile app only, no IMAP/POP. It isn't offered in every region, so check at signup. |
| Zoho Mail Lite | About USD 1/user/month, billed yearly | Cheap real mailbox; less familiar than Gmail. |
| Cloudflare Email Routing → Gmail | Free | Forwarding only. Mail sent to info@ lands in kbstylish2019@gmail.com. Replying *as* info@ needs extra setup and lands in spam more often. Also needs DNS moved to Cloudflare, which we'd rather not touch. |

The "about $12" figure Shishir quoted earlier is high: Starter is USD 7 on an annual plan,
USD 8.40 monthly. $12–14 is the Business Standard tier.

Sources: workspace.google.com/pricing; websnp.com/help/google-workspace-price-in-nepal;
zoho.com/mail pricing summaries (capterra.com, aiproductivity.ai/pricing/zoho-mail). Confirm the
final price at checkout. Nothing has been bought.

## WhatsApp draft (romanized Nepali) — Shishir sends, not us

> KB dai, info@kbstylish.com.np ko lagi Google Workspace (Gmail jastai) recommend garchhu: 1 jana user ko $7/mahina (annual plan ma, barsa ko ~$84), monthly lida $8.40. Aghi bhaneko $12 bhanda sasto parchha.
> Ekdam sasto chahiyo bhane Zoho Mail free/~$1 mahina ma pani hunchha tara Gmail jasto sajilo chhaina.
> Tapai le OK garnu bhayo bhane card bata account kholna help garchhu, setup ra DNS hami milai dinchhau.
