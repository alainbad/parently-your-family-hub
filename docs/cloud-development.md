# Cloud development and Mac updates

GitHub is the source of truth for Parently source code. Work from the laptop through cloud tools without cloning the project or downloading files. Browser and application caches can still retain data; this workflow cannot guarantee zero device storage.

Make changes on a branch, validate them, and merge a reviewed pull request into main. Draft pull requests are not released builds. Lovable follows its connected branch; verify that branch in the project settings.

## On the Mac

The Mac checkout does not update merely because you open its folder or Xcode. After this change is merged, bring it into your existing checkout once:

1. Open Terminal in the Parently repository.
2. Run `git status`. Preserve any local work before proceeding.
3. Ensure you are on main and run `git pull --ff-only origin main`. If Git reports a conflict or divergence, stop and review it.
4. For later updates, double-click `scripts/update-on-mac.command`, or run `bash scripts/update-on-mac.command` from the repository.

The updater only fast-forwards a clean main branch from the expected GitHub repository. It stops for local changes, untracked files (even if hidden by Git's status configuration), another branch, or unpublished local commits. It also refuses to overwrite ignored local files when an incoming commit would track the same path. It does not reset, clean, stash, install dependencies, rebuild the iOS app, or launch Xcode.

Automatic updates require a one-time launcher setup on the Mac; this change does not install one. Until that setup is completed, run the updater before opening the project. Do not use background auto-pulls while editing or building.

After source updates, follow the repository's dependency, Capacitor, and Xcode build instructions. Certificates, provisioning profiles, environment secrets, and database data do not sync through Git. Keep credentials out of commits.

## Review checklist

- Track shows the saved baby name and age, or pregnancy week.
- Missing profile data and signed-out users see a neutral fallback (or their local onboarding age/week).
- Switching accounts does not retain the previous baby's name.
- Home no longer labels development as on track based only on a date.
- On a disposable Mac checkout, verify clean fast-forward success and refusal for dirty, diverged, ahead, and non-main checkouts.

## Cloud validation — December 30, 2026

Validation ran in an isolated Linux cloud checkout, with no project download to the user's laptop and no production database access.

- Production web build: passed (`npm run build`). Existing dependency deprecation and bundler warnings remain non-blocking.
- TypeScript: passed (`npx tsc --noEmit`).
- Changed application files: ESLint passed.
- Regression suite: 50 tests passed (`node --test tests/*.test.mjs`), including the 28 existing tests.
- Added date checks for calendar anniversaries, month ends, leap years, daylight saving, invalid dates, and future birth dates. These caught and corrected inaccurate month/year labels.
- Added React static-render tests for the actual Track header with mocked auth/query data: guests, missing profiles, names, ages, pregnancy weeks, account switching, and escaped HTML-like names.
- Added updater integration tests with disposable Git repositories: clean update/repeat, dirty/staged/untracked changes, hidden untracked files, ignored-file collisions, another branch, detached HEAD, unpublished/divergent commits, and unexpected origin. The tests redirect only fetch transport to a local test remote; no GitHub branch is changed by the tests.
- Shell syntax: passed (`bash -n scripts/update-on-mac.command`).

Browser visual checks remain pending: the cloud runtime had no usable Chromium binary, and the browser download endpoint returned HTTP 403. Static React rendering is not a substitute for visual or interaction testing. The updater has not yet been executed on macOS, and Xcode/device checks and automatic Mac launcher setup remain pending. Keep the pull request as a draft until those checks are completed.
