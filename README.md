# Activity

Review what this browser sent to the network on behalf of the signed-in account. Open an entry to see its source app, actions, network response, and the original transaction bytes where available. A separate inclusion check reports what Supervisor verified for a particular block. The network reports finality.

Activity runs inside Home as `@activity`. It has no server service or client plugin of its own. Home asks for access on the first read. To manage access later, go to **Settings → Apps → Activity**. History stays with Supervisor on this browser. Other browsers and devices have separate records.

## Build and test

Open this repository in PsiDE, then use Build and Tests. With the matching PsiSDK installed, the equivalent terminal commands are

```sh
psidk build . --out ../activity-build --sandbox
psidk test . --all
node --test tests/*.test.cjs
```

The browser tests load the real page with a test-only Home interface. The Node tests exercise navigation, log requests, interpretation of responses, and safe rendering. For a static preview, run `sh tools/preview.sh ../activity-preview` and serve that folder locally. Only the preview uses sample rows. Try `?state=empty`, `?state=leave`, `?state=ask`, `?state=away` or `?state=hostile`.

## Integration

- The SDK web profile bundles the entry in `src/main.ts` and serves the static files in `public/`. The SDK bundles the data adapter with the page. At runtime it imports the network's own `/common/common-lib.js` and calls `clientPlugin().signedLog` through Home.
- Activity asks for 50 rows at a time, then requests a single transaction by time and name for its bytes. A failed read clears the previous results. Only a click on **Ask me again** explicitly asks Home to repeat a permission prompt.
- The host supplies `/common/preferences.js`. The generated policy permits framing by Home and prevents the app opening its own frames.
- Psinet owns the package and listing transactions. The application provides the Store metadata and artwork in `profile.json` and `appstore/`.

## Origin

Adapted from [Psibase Activity at 7738fe6387](https://github.com/gofractally/psibase/tree/7738fe63875c121f9899c05c83f4b60682fb3d5d/packages/user/Activity), the last parent before extraction. The original page, artwork, preview and tests have been retained with local paths, SDK build integration, permission handling and inclusion results. The test harness in `tests/test.ts` is adapted from the PsiSDK Headcount example. See [LICENSE](LICENSE).
