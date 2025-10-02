# Performance Optimization Guide

## Database Query Optimization

### Indexing Strategy

#### Essential Indexes
```sql
-- Student lookups
CREATE INDEX idx_students_admission_number ON students(admission_number);
CREATE INDEX idx_students_status ON students(status) WHERE status = 'active';

-- Invoice queries
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_student_term ON invoices(student_id, term_id);
CREATE INDEX idx_invoices_due_date ON invoices(due_date) WHERE status = 'pending';

-- Payment queries
CREATE INDEX idx_payments_invoice ON payments(invoice_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_created ON payments(created_at DESC);

-- Grade queries
CREATE INDEX idx_grades_assessment ON grades(assessment_id);
CREATE INDEX idx_grades_student ON grades(student_id);

-- Attendance queries
CREATE INDEX idx_attendance_records_session ON attendance_records(session_id);
CREATE INDEX idx_attendance_records_student ON attendance_records(student_id);
CREATE INDEX idx_attendance_sessions_date ON attendance_sessions(date DESC);

-- Enrollment queries
CREATE INDEX idx_enrollments_student_year ON enrollments(student_id, academic_year_id);
CREATE INDEX idx_enrollments_class_status ON enrollments(class_section_id, status);
```

### Query Optimization Tips

#### 1. Use Selective Queries
```typescript
// ❌ Bad: Fetching unnecessary data
const { data } = await supabase
  .from('students')
  .select('*');

// ✅ Good: Select only needed columns
const { data } = await supabase
  .from('students')
  .select('id, full_name, admission_number')
  .limit(50);
```

#### 2. Implement Pagination
```typescript
// ✅ Always paginate large datasets
const pageSize = 50;
const { data, count } = await supabase
  .from('students')
  .select('*', { count: 'exact' })
  .range(page * pageSize, (page + 1) * pageSize - 1);
```

#### 3. Use Filters Efficiently
```typescript
// ✅ Filter on indexed columns
const { data } = await supabase
  .from('invoices')
  .select('*')
  .eq('status', 'pending')
  .gte('due_date', today)
  .order('due_date', { ascending: true });
```

#### 4. Avoid N+1 Queries
```typescript
// ❌ Bad: Multiple queries
const students = await fetchStudents();
for (const student of students) {
  const grades = await fetchGrades(student.id); // N+1 problem
}

// ✅ Good: Use joins
const { data } = await supabase
  .from('students')
  .select(`
    *,
    grades(*)
  `)
  .limit(50);
```

### Caching Strategies

#### 1. React Query Configuration
```typescript
// Configure sensible defaults
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});
```

#### 2. Cache Frequently Used Data
```typescript
// Cache reference data longer
const { data: academicYears } = useQuery({
  queryKey: ['academicYears'],
  queryFn: fetchAcademicYears,
  staleTime: 30 * 60 * 1000, // 30 minutes
  cacheTime: 60 * 60 * 1000  // 1 hour
});
```

#### 3. Implement Optimistic Updates
```typescript
const mutation = useMutation({
  mutationFn: updateStudent,
  onMutate: async (newData) => {
    // Cancel outgoing refetches
    await queryClient.cancelQueries({ queryKey: ['students'] });
    
    // Snapshot previous value
    const previous = queryClient.getQueryData(['students']);
    
    // Optimistically update
    queryClient.setQueryData(['students'], (old) => ({
      ...old,
      ...newData
    }));
    
    return { previous };
  },
  onError: (err, newData, context) => {
    // Rollback on error
    queryClient.setQueryData(['students'], context.previous);
  }
});
```

---

## Frontend Performance

### Code Splitting

#### 1. Route-Based Splitting
```typescript
// Lazy load routes
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const Students = lazy(() => import('@/pages/Students'));
const Grades = lazy(() => import('@/pages/Grades'));

// Wrap in Suspense
<Suspense fallback={<LoadingSpinner />}>
  <Routes>
    <Route path="/dashboard" element={<Dashboard />} />
    <Route path="/students" element={<Students />} />
    <Route path="/grades" element={<Grades />} />
  </Routes>
</Suspense>
```

#### 2. Component-Based Splitting
```typescript
// Heavy components
const ReportGenerator = lazy(() => import('@/components/reports/ReportGenerator'));
const ChartDashboard = lazy(() => import('@/components/analytics/ChartDashboard'));
```

### Image Optimization

#### 1. Lazy Loading
```typescript
<img
  src={photo}
  alt="Student"
  loading="lazy"
  className="w-full h-full object-cover"
/>
```

#### 2. Responsive Images
```typescript
<picture>
  <source
    media="(min-width: 1024px)"
    srcSet={`${photo}?width=400`}
  />
  <source
    media="(min-width: 768px)"
    srcSet={`${photo}?width=300`}
  />
  <img
    src={`${photo}?width=200`}
    alt="Student"
    loading="lazy"
  />
</picture>
```

### Virtual Scrolling

#### For Large Lists
```typescript
import { VirtualizedList } from '@/components/shared/VirtualizedList';

<VirtualizedList
  items={students}
  itemHeight={60}
  renderItem={(student) => (
    <StudentCard key={student.id} student={student} />
  )}
/>
```

### Debouncing & Throttling

#### Search Input
```typescript
import { useDebounce } from '@/hooks/useDebounce';

const SearchInput = () => {
  const [value, setValue] = useState('');
  const debouncedValue = useDebounce(value, 500);
  
  useEffect(() => {
    if (debouncedValue) {
      performSearch(debouncedValue);
    }
  }, [debouncedValue]);
  
  return (
    <input
      value={value}
      onChange={(e) => setValue(e.target.value)}
    />
  );
};
```

---

## Edge Function Performance

### Optimization Tips

#### 1. Minimize Cold Starts
```typescript
// Keep functions warm with scheduled pings
export const handler = async (req: Request) => {
  // Handle warmup requests quickly
  if (req.headers.get('x-warmup') === 'true') {
    return new Response('OK', { status: 200 });
  }
  
  // Regular logic
  // ...
};
```

#### 2. Efficient Database Queries
```typescript
// Use connection pooling efficiently
const { data, error } = await supabase
  .from('table')
  .select('column1, column2') // Only needed columns
  .limit(100) // Always limit
  .single(); // Use single() when expecting one row
```

#### 3. Parallel Execution
```typescript
// Execute independent operations in parallel
const [students, invoices, grades] = await Promise.all([
  fetchStudents(),
  fetchInvoices(),
  fetchGrades()
]);
```

#### 4. Response Streaming
```typescript
// For large responses, use streaming
return new Response(
  new ReadableStream({
    async start(controller) {
      for await (const chunk of dataChunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    }
  }),
  {
    headers: {
      'Content-Type': 'application/json',
      'Transfer-Encoding': 'chunked'
    }
  }
);
```

---

## Monitoring Performance

### Key Metrics to Track

#### 1. Frontend Metrics
- **First Contentful Paint (FCP)**: < 1.8s
- **Largest Contentful Paint (LCP)**: < 2.5s
- **Time to Interactive (TTI)**: < 3.8s
- **Cumulative Layout Shift (CLS)**: < 0.1

#### 2. API Metrics
- **Response Time (p95)**: < 500ms
- **Response Time (p99)**: < 1000ms
- **Error Rate**: < 1%
- **Throughput**: Requests per second

#### 3. Database Metrics
- **Query Time (p95)**: < 100ms
- **Connection Pool Usage**: < 80%
- **Cache Hit Rate**: > 80%
- **Slow Query Count**: Monitor and optimize

### Performance Monitoring Tools

#### Built-in Browser Tools
```typescript
// Performance API
performance.mark('start-operation');
// ... operation
performance.mark('end-operation');
performance.measure('operation-duration', 'start-operation', 'end-operation');

const measure = performance.getEntriesByName('operation-duration')[0];
console.log(`Operation took ${measure.duration}ms`);
```

#### Custom Monitoring Hook
```typescript
import { useEffect } from 'react';
import { Analytics } from '@/lib/analytics';

export function usePerformanceMonitoring(componentName: string) {
  useEffect(() => {
    const startTime = performance.now();
    
    return () => {
      const duration = performance.now() - startTime;
      Analytics.trackPerformance(componentName, duration);
    };
  }, [componentName]);
}
```

---

## Production Optimization Checklist

### Pre-Deployment
- [ ] Run production build (`npm run build`)
- [ ] Analyze bundle size (`npm run build -- --analyze`)
- [ ] Check for console warnings/errors
- [ ] Test with production API endpoints
- [ ] Enable compression (gzip/brotli)
- [ ] Configure CDN for static assets
- [ ] Set up proper caching headers

### Database
- [ ] All essential indexes created
- [ ] Slow queries identified and optimized
- [ ] Connection pooling configured
- [ ] Query result caching implemented
- [ ] Database backups automated

### Frontend
- [ ] Code splitting implemented
- [ ] Images optimized and lazy-loaded
- [ ] Virtual scrolling for large lists
- [ ] Debouncing on search inputs
- [ ] Service worker for offline support

### Monitoring
- [ ] Performance monitoring configured
- [ ] Error tracking set up
- [ ] Database query monitoring enabled
- [ ] API endpoint monitoring active
- [ ] User experience metrics tracked

---

## Common Performance Issues

### Issue: Slow Initial Load
**Causes**:
- Large bundle size
- No code splitting
- Unoptimized images

**Solutions**:
- Implement route-based code splitting
- Lazy load heavy components
- Optimize and compress images
- Use CDN for static assets

### Issue: Slow List Rendering
**Causes**:
- Rendering too many items
- No virtualization
- Expensive computations per item

**Solutions**:
- Implement virtual scrolling
- Add pagination
- Memoize expensive calculations
- Use `React.memo` for list items

### Issue: Slow Search
**Causes**:
- No debouncing
- Client-side filtering of large datasets
- Multiple API calls

**Solutions**:
- Add debouncing (300-500ms)
- Server-side filtering with indexes
- Batch multiple filters into one query

### Issue: Memory Leaks
**Causes**:
- Event listeners not cleaned up
- Subscriptions not unsubscribed
- Large cached data not cleared

**Solutions**:
- Clean up in useEffect return
- Unsubscribe from realtime channels
- Configure proper cache limits

---

## Performance Testing

### Load Testing Script
```typescript
// Simple load test for critical endpoints
const loadTest = async () => {
  const endpoints = [
    '/api/students',
    '/api/invoices',
    '/api/grades'
  ];
  
  const concurrency = 10;
  const requests = 100;
  
  for (const endpoint of endpoints) {
    const start = Date.now();
    
    const promises = Array.from({ length: requests }, () =>
      fetch(endpoint)
    );
    
    await Promise.all(promises);
    
    const duration = Date.now() - start;
    const rps = requests / (duration / 1000);
    
    console.log(`${endpoint}: ${rps.toFixed(2)} req/s`);
  }
};
```

---

## Resources

- [Web Vitals](https://web.dev/vitals/)
- [React Performance](https://react.dev/learn/render-and-commit)
- [Supabase Performance](https://supabase.com/docs/guides/performance)
- [Database Indexing](https://www.postgresql.org/docs/current/indexes.html)
