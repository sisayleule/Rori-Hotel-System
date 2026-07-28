# Rollback and Safety Plan

## The Main Branch is Untouched

The `main` branch and current Render deployment remain **completely untouched** and continue as the live production system throughout every phase of this migration (Phase 0 through Phase 6).

All migration work happens on the `supabase-migration` branch, which is completely separate.

## MongoDB Backup is the Recovery Point

The full MongoDB backup created in Phase 0 Step 2 is located at:

```
mongodb-backup-2026-07-22/
```

This backup contains a complete point-in-time snapshot of all collections:
- users (22 documents)
- students (7 documents)
- finalresults (0 documents)
- supervisorscores (2 documents)
- studentfeedbacks (2 documents)
- messages (4 documents)
- notifications (13 documents)
- journals (1 document)

**This backup is the recovery point if anything goes wrong during migration.**

**DO NOT DELETE THIS FOLDER** until the migration is fully complete, verified in production, and running stable for at least 1 week.

## Cutover Only Happens After Phase 5 Passes

The actual cutover (switching production from MongoDB to Supabase) only happens in **Phase 6**, and **only after** Phase 5 testing passes completely.

Phase 5 testing includes:
- Data integrity verification (comparing MongoDB vs Supabase)
- API response comparison (ensuring identical behavior)
- Frontend integration testing (ensuring UI works unchanged)
- Performance testing (ensuring acceptable response times)

**If Phase 5 testing fails, we DO NOT proceed to Phase 6. The migration pauses until issues are resolved.**

## How to Fully Abandon the Migration

To completely abandon the migration at any point and return to the current working system:

### Option 1: Delete the Branch (Safest)
```bash
# Switch back to main branch
git checkout main

# Delete the migration branch locally
git branch -D supabase-migration

# Delete the migration branch remotely (if pushed)
git push origin --delete supabase-migration
```

### Option 2: Keep the Branch for Reference
```bash
# Just switch back to main
git checkout main

# The supabase-migration branch remains but is not active
# The live system continues on main with zero changes
```

### What Deleting the Branch Does

Deleting the `supabase-migration` branch and the `supabase-migration/` folder means:
- The live app on `main` continues unchanged
- No Supabase code is deployed
- MongoDB continues as the production database
- Render continues deploying from `main` branch
- Zero impact on users or production system

**Nothing about the live app changes - it's as if the migration never started.**

## During Each Phase

### Phase 0 (Current)
- ✅ Safety nets created
- ✅ MongoDB backup complete
- ✅ Isolated workspace ready
- 🔒 Main branch untouched

### Phase 1 (SQL Schema)
- SQL files written in `supabase-migration/sql/`
- Tables created in Supabase dashboard
- 🔒 No changes to rori-hotel/server or rori-hotel/client
- 🔒 Main branch untouched

### Phase 2 (RLS Policies)
- RLS policies written in `supabase-migration/policies/`
- Policies applied in Supabase dashboard
- 🔒 No changes to rori-hotel/server or rori-hotel/client
- 🔒 Main branch untouched

### Phase 3 (Data Migration)
- Migration scripts run from `supabase-migration/scripts/`
- Data copied from MongoDB backup to Supabase
- 🔒 Original MongoDB database is READ-ONLY (never modified)
- 🔒 Main branch untouched

### Phase 4 (New Routes)
- New routes written in `supabase-migration/routes/`
- Routes tested locally against Supabase
- 🔒 Original routes in rori-hotel/server/routes/ are NOT modified
- 🔒 Main branch untouched

### Phase 5 (Testing)
- Test scripts written in `supabase-migration/tests/`
- Comprehensive testing of new routes vs old routes
- Compare MongoDB vs Supabase responses
- 🔒 Testing only - no production changes
- 🔒 Main branch untouched

### Phase 6 (Cutover)
**THIS IS THE ONLY PHASE THAT TOUCHES PRODUCTION**
- Swap route files in rori-hotel/server/routes/
- Update server.js to use Supabase client
- Commit to `supabase-migration` branch
- Merge `supabase-migration` into `main`
- Render deploys the new code
- **At this point, cutover is complete**

## If Something Goes Wrong After Cutover

If issues are discovered **after** Phase 6 cutover and the new Supabase code is live:

### Immediate Rollback (Fastest)
```bash
# Revert the merge commit
git revert -m 1 <merge-commit-hash>
git push origin main

# Render auto-deploys the reverted code
# MongoDB is back as the production database
```

### Complete Rollback (If needed)
```bash
# Hard reset to before the merge
git reset --hard <commit-before-merge>
git push --force origin main

# Render deploys the old code
# MongoDB is back as the production database
```

### Data Recovery (If data was modified)
```bash
# Restore from MongoDB backup
mongorestore --uri="<MONGODB_URI>" --dir="mongodb-backup-2026-07-22"
```

## Safety Checklist

Before each phase, verify:
- [ ] `main` branch is deployable and working
- [ ] MongoDB backup exists and is intact
- [ ] Current phase work is on `supabase-migration` branch only
- [ ] No files in `rori-hotel/server` or `rori-hotel/client` have been modified (except Phase 6)

Before Phase 6 cutover, verify:
- [ ] Phase 5 testing passed 100%
- [ ] Backup is verified and accessible
- [ ] Rollback plan is documented and understood
- [ ] Team is ready to monitor production after cutover
- [ ] Off-hours cutover window is scheduled (low traffic time)

## Key Principle

**The migration is safe because the live system remains completely unchanged until Phase 6.**

If we stop at any point before Phase 6, nothing happens to production. The migration work simply sits in a separate branch, and the live app continues as normal.

---

**Last Updated:** 2026-07-22  
**Current Phase:** Phase 0 Complete  
**Main Branch Status:** ✅ Untouched and Stable  
**Backup Status:** ✅ Complete (19.21 KB, 8 collections)
