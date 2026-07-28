# DNS Resolution Issue Analysis

**Date:** July 25, 2026  
**Status:** 🟡 Intermittent - Self-Resolved

---

## Issue Summary

Intermittent DNS resolution failures when connecting to Supabase:
```
Error: getaddrinfo ENOTFOUND lgkhqoaonpdpqwfzibdi.supabase.co
```

---

## Occurrence Log

### Instance 1: July 25, 2026 - Evening

**Timestamp:** Approximately 6:00 PM (based on server logs)

**Error Details:**
```javascript
[Notifications] Error fetching notifications: {
  message: 'TypeError: fetch failed',
  details: 'TypeError: fetch failed\n\nCaused by: Error: getaddrinfo ENOTFOUND lgkhqoaonpdpqwfzibdi.supabase.co (ENOTFOUND)\nError: getaddrinfo ENOTFOUND lgkhqoaonpdpqwfzibdi.supabase.co\n    at GetAddrInfoReqWrap.onlookupall [as oncomplete] (node:dns:122:26)',
  hint: '',
  code: ''
}
GET /api/notifications 500 25836.446 ms - 43
```

**Context:**
- College manager was logged in and viewing notifications
- GET /api/notifications endpoint failing repeatedly
- Response time: 25+ seconds (indicating DNS timeout)
- Multiple failed attempts with same error

**Resolution:**
- Self-resolved after approximately 5-10 minutes
- No code changes required
- Server continued running
- Subsequent requests succeeded with normal response times (~500-1500ms)

**Status Check After Resolution:**
```
GET /api/notifications 304 1763.611 ms - -
GET /api/notifications 304 601.034 ms - -
GET /api/notifications 304 807.715 ms - -
```
✅ DNS resolution working normally

---

## Root Cause Analysis

### Possible Causes

1. **Local Network Issue**
   - Temporary internet connectivity problem
   - Router/modem DNS cache issue
   - ISP DNS server temporarily unavailable

2. **Windows DNS Cache**
   - Windows DNS resolver cache corruption
   - Stale DNS entries
   - DNS cache not refreshing properly

3. **Supabase Infrastructure** (Less Likely)
   - Temporary DNS propagation issue
   - Supabase edge node temporarily unavailable
   - Regional routing issue

4. **Local Firewall/Antivirus**
   - Temporary blocking of outbound HTTPS connections
   - DNS query filtering
   - Packet inspection causing delays

### Most Likely Cause

**Windows DNS cache issue** combined with **temporary network instability**:
- Error occurred during active development/testing
- Multiple rapid requests to Supabase API
- Windows DNS cache may have been exhausted or corrupted
- Self-resolved without intervention (typical of cache issues)

---

## Connection to Earlier "Bugs"

### 🔍 Critical Question: Were Earlier Issues Actually DNS Problems?

Today we chased several "code bugs" that might have been network issues:

#### Earlier Registration Failures
**What we thought:**
- RLS policy violations
- Wrong project ID in connection string
- Service role key not bypassing RLS

**What might have happened:**
- Some failures could have been DNS timeouts
- Intermittent network issues made debugging harder
- We fixed real issues (RLS, college mapping), but DNS added noise

#### Evidence Supporting DNS Theory
1. **Intermittent nature:** Registration worked sometimes, failed other times
2. **Long delays:** Some requests took 10-20+ seconds (DNS timeout symptom)
3. **Multiple retry attempts:** Error persisted across attempts, then suddenly worked
4. **No code changes required:** DNS issue self-resolved

#### Evidence Against DNS Theory
1. **Specific error codes:** Got PostgreSQL error 42501 (RLS violation), not network errors
2. **Consistent reproduction:** RLS issue was reproducible 100% with RLS enabled
3. **SQL verification:** Could verify RLS policies directly in Supabase Dashboard
4. **Fix verification:** SECURITY DEFINER function fix worked immediately

### Conclusion on Earlier Issues

**Real bugs we fixed:**
- ✅ RLS blocking registration (needed SECURITY DEFINER function)
- ✅ College name mapping missing (needed mapping logic)
- ✅ Stale Postgres connection with wrong project ID

**Possible DNS component:**
- 🟡 Some intermittent failures might have been DNS
- 🟡 Made debugging harder by adding randomness
- 🟡 But the core issues were real code/config problems

---

## Impact Assessment

### Direct Impact
- **Failed requests:** GET /api/notifications returned 500 errors
- **User experience:** College manager couldn't load notifications
- **Duration:** ~5-10 minutes of downtime for affected endpoints

### Indirect Impact
- **Development confusion:** Hard to distinguish DNS issues from code bugs
- **Testing delays:** Intermittent failures slow down verification
- **False positives:** Some "bugs" might have been network issues

### System Stability
- **Server kept running:** Node.js handled errors gracefully
- **No crashes:** Error handling prevented server death
- **Automatic recovery:** System recovered when DNS resolved
- **No data loss:** No database operations affected

---

## Mitigation Strategies

### Immediate Actions (If It Happens Again)

1. **Check Internet Connectivity**
   ```bash
   # PowerShell
   Test-NetConnection -ComputerName lgkhqoaonpdpqwfzibdi.supabase.co -Port 443
   
   # Alternative
   ping lgkhqoaonpdpqwfzibdi.supabase.co
   ```

2. **Flush Windows DNS Cache**
   ```bash
   # PowerShell (Run as Administrator)
   Clear-DnsClientCache
   
   # Or command prompt
   ipconfig /flushdns
   ```

3. **Check Supabase Status**
   - Visit https://status.supabase.com/
   - Check for reported outages or incidents

4. **Restart Network Adapter**
   ```bash
   # PowerShell (Run as Administrator)
   Restart-NetAdapter -Name "Ethernet" # or "Wi-Fi"
   ```

5. **Use Alternative DNS Servers**
   - Switch to Google DNS (8.8.8.8, 8.8.4.4)
   - Or Cloudflare DNS (1.1.1.1, 1.0.0.1)

### Long-term Solutions

1. **Implement Retry Logic with Exponential Backoff**
   ```javascript
   // In supabaseClient.js or as middleware
   async function retryWithBackoff(fn, maxRetries = 3) {
     for (let i = 0; i < maxRetries; i++) {
       try {
         return await fn();
       } catch (err) {
         if (err.code === 'ENOTFOUND' && i < maxRetries - 1) {
           await new Promise(r => setTimeout(r, Math.pow(2, i) * 1000));
           continue;
         }
         throw err;
       }
     }
   }
   ```

2. **Add Connection Health Checks**
   ```javascript
   // Periodic health check to detect DNS issues early
   setInterval(async () => {
     try {
       await supabase.from('users').select('id').limit(1);
       console.log('[Health] Supabase connection OK');
     } catch (err) {
       console.error('[Health] Supabase connection FAILED:', err.message);
     }
   }, 60000); // Every minute
   ```

3. **Implement Circuit Breaker Pattern**
   - Detect repeated failures
   - Temporarily stop making requests
   - Return cached data or friendly error message
   - Automatically retry after cooldown period

4. **Add Better Error Handling**
   ```javascript
   // Distinguish DNS errors from other errors
   if (error.code === 'ENOTFOUND') {
     console.error('[DNS] Cannot resolve Supabase hostname - check internet connection');
     return res.status(503).json({ 
       message: 'Service temporarily unavailable - network issue',
       retryAfter: 60 
     });
   }
   ```

5. **Use Supabase Client Connection Pooling**
   - Already implemented via Supabase JS client
   - Maintains persistent connections
   - Reduces DNS lookup frequency

---

## Monitoring Recommendations

### What to Log

```javascript
// Add to all route error handlers
catch (error) {
  console.error('=== ERROR DETAILS ===');
  console.error('Timestamp:', new Date().toISOString());
  console.error('Error type:', error.name);
  console.error('Error code:', error.code);
  console.error('Error message:', error.message);
  console.error('Is network error:', error.code === 'ENOTFOUND' || error.code === 'ETIMEDOUT');
  console.error('Stack:', error.stack);
  console.error('====================');
}
```

### Metrics to Track

1. **DNS resolution time:** How long lookups take
2. **Failed request rate:** Percentage of 500 errors
3. **Error types:** Categorize by error code (ENOTFOUND, ETIMEDOUT, etc.)
4. **Recovery time:** How long until service resumes
5. **Request duration:** Detect slow requests (>5s = likely DNS issue)

---

## Testing During DNS Issues

### If DNS Issue Recurs During Testing

**DON'T:**
- Assume code is broken
- Change RLS settings
- Modify database configuration
- Disable security features

**DO:**
1. Check if it's a network issue first (ping, DNS flush)
2. Wait 5-10 minutes for auto-recovery
3. Test other websites to confirm internet works
4. Check Supabase status page
5. Document exact error and timestamp
6. Continue testing after resolution

### Distinguishing DNS from Code Issues

| Symptom | DNS Issue | Code Issue |
|---------|-----------|------------|
| Error type | `ENOTFOUND`, `ETIMEDOUT` | `42501`, `23505`, etc. |
| Response time | 20-30+ seconds | < 5 seconds |
| Consistency | Intermittent, comes and goes | Consistent, reproducible |
| Recovery | Self-resolves after time | Requires code change |
| Scope | Affects all endpoints equally | Affects specific operations |
| Fix | Network troubleshooting | Code/config change |

---

## Future Occurrences

### What to Capture

If this happens again:

```javascript
// In error handler, log these details:
{
  timestamp: new Date().toISOString(),
  errorName: error.name,
  errorCode: error.code,
  errorMessage: error.message,
  requestUrl: req.originalUrl,
  requestMethod: req.method,
  userId: req.user?.userId,
  userRole: req.user?.role,
  responseTime: Date.now() - requestStartTime,
  dnsResolutionTime: /* if measurable */,
  retryAttempts: /* if retry logic added */
}
```

### Escalation Criteria

Report to Supabase support if:
- Persists for > 30 minutes
- Happens repeatedly (> 3 times per day)
- Affects production users
- No local network issues found
- Supabase status page shows no incidents

---

## Related Issues

### Known DNS-Sensitive Scenarios

1. **High-frequency polling:** Frontend polling notifications every 5-10 seconds
2. **Rapid development restarts:** Server restarting frequently during testing
3. **Multiple concurrent users:** Load testing with many simultaneous requests
4. **Cloudflare Workers (if used):** Edge network DNS propagation delays

### Not DNS-Related (Confirmed)

1. **RLS registration errors:** Real RLS policy issue (fixed with SECURITY DEFINER)
2. **College name mapping:** Real business logic gap (fixed with mapping code)
3. **JSX syntax errors:** Real frontend compilation issues (fixed with JSX cleanup)

---

## Summary

### Current Status
🟢 **Resolved** - DNS is working normally as of current check

### Risk Level
🟡 **MEDIUM** - Intermittent issue, self-resolving, minimal impact

### Action Required
- ✅ Document issue (this file)
- ✅ Add monitoring to detect recurrence
- 🔄 Consider implementing retry logic (optional)
- ⏸️ No immediate action needed if stable

### Key Takeaway

**DNS issues can masquerade as code bugs.** When debugging intermittent failures:
1. Check for network issues first
2. Flush DNS cache
3. Wait for auto-recovery
4. Then investigate code if issue persists

**The RLS and college mapping issues were REAL bugs,** but DNS issues might have made debugging harder by adding random failures to the mix.

---

**Next Steps:** Monitor server logs for additional DNS errors. If issue recurs frequently, implement retry logic and connection health checks.
