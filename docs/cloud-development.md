# Cloud development and Mac updates

GitHub is the source of truth for Parently source code. Work from the laptop through cloud tools without cloning the project or downloading files. Browser and application caches can still retain data; this workflow cannot guarantee zero device storage.

Make changes on a branch, validate them, and merge a reviewed pull request into main. Draft pull requests are not released builds. Lovable follows its connected branch; verify that branch in the project settings.

## On the Mac

The Mac checkout does not update merely because you open its folder or Xcode. After this change is merged, bring it into your existing checkout once:

1. Open Terminal in the Parently repository.
2. Run `git status`. Preserve any local work before proceeding.
3. Ensure you are on main and run `git pull --ff-only origin main`. If Git reports a conflict or divergence, stop and review it.
4. For later updates, double-click `scripts/update-on-mac.command`, or run `bash scripts/update-on-mac.command` from the repository.

The updater only fast-forwards a clean main branch from the expected GitHub repository. It stops for local changes, untracked files, another branch, or unpublished local commits. It does not reset, clean, stash, install dependencies, rebuild the iOS app, or launch Xcode.

Automatic updates require a one-time launcher setup on the Mac; this change does not install one. Until that setup is completed, run the updater before opening the project. Do not use background auto-pulls while editing or building.

After source updates, follow the repository's dependency, Capacitor, and Xcode build instructions. Certificates, provisioning profiles, environment secrets, and database data do not sync through Git. Keep credentials out of commits.

## Review checklist

- Track shows the saved baby name and age, or pregnancy week.
- Missing profile data and signed-out users see a neutral fallback (or their local onboarding age/week).
- Switching accounts does not retain the previous baby's name.
- Home no longer labels development as on track based only on a date.
- On a disposable Mac checkout, verify clean fast-forward success and refusal for dirty, diverged, ahead, and non-main checkouts.
