# Age rating (IARC questionnaire) guidance

Microsoft Store policy 11.11.1 requires an age rating when you submit, completed through the International Age Rating Coalition (IARC) questionnaire in Partner Center. Answer truthfully and re-answer if the app changes (11.11.2). Expected result: the lowest rating in every system (for example ESRB Everyone, PEGI 3, USK 0, ClassInd L).

Partner Center wording changes over time, so match each answer to the question's meaning:

| Topic | Answer | Why |
| --- | --- | --- |
| Product type | Education / reference app, not a game | Practice, calculators and reports |
| Violence, blood, fear | None | No such content. Math and reading passages are original, calm texts (a lost kite, bees, volcanoes, a science fair) |
| Sexual content or nudity | None | |
| Profanity or crude humor | None | |
| Controlled substances (drugs, alcohol, tobacco) | None | |
| Gambling or simulated gambling | None | No chance-based rewards, loot boxes or betting |
| User-generated content, chat, user interaction | No | No accounts, no chat, nothing is shared with other users |
| Shares the user's location | No | The app never reads location |
| Collects or shares personal information | No | No accounts, no analytics, nothing leaves the device |
| In-app purchases or digital goods | No | The app is free, no purchases, no ads |
| Ads | No ads | |
| Unrestricted internet or web browsing inside the app | No | The app has no browser. Its content security policy only allows loading its own files |
| Links to external web pages | Yes, if asked | Only in the parent area (behind an adult question), opening taleemsquare.com in the system browser. Answer Yes to a "links to websites" style question and nothing else changes the rating |

Other declarations in Partner Center (Properties and Pricing):

- Directed at children: policy 10.10.6 says to notify Microsoft if the product is directed at children under 13. The app is designed for children, so declare it. There are no ads, so the ad-content part of 10.10.6 is not triggered.
- Personal information: policy 10.5.1 says a privacy policy is needed if the product accesses, collects or transmits personal information, or if required by law. The app collects none, but supply the privacy policy URL anyway (the form asks for it and a children's product should have one): `https://taleemsquare.github.io/learning-app/privacy.html`.
- Children's privacy law (policy 10.5.8): no personal information is collected, so there is no consent flow. The privacy page says so.
- Policy 11.15 (child safety): no user-generated content, no chat, no adult themes, no links to outside content in the child area.
- Pricing: free. Markets: all markets the owner is happy with. Device family: Windows desktop (and tablet mode).
