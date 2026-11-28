# pr-pipeline-sandbox

This public repository holds no product code: it is a test bed for melodic-software's PR-pipeline
CI lanes. Its workflows exercise lane gates, token scoping and signed model commits end to end
before those lanes run on a real repository.

## Forcing CI red

A `.ci-force-red` file at the repository root of a pull request branch makes `CI Status` fail;
delete it to make the check pass again. The file works on both `pull_request` and `merge_group`
runs, where a label would not reach a merge-group run.

Phase 9 case 12: this line is the push to main that starts the dispatcher.

S1 post-deploy: this line is the push to main that starts the dispatcher.
