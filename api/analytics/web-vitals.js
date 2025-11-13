/**
 * Vercel Serverless Function for Web Vitals Analytics
 * Receives Core Web Vitals metrics from the frontend
 */

export default async function handler(req, res) {
  // Only accept POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const metric = req.body;

    // Validate metric data
    if (!metric.name || !metric.value) {
      return res.status(400).json({ error: 'Invalid metric data' });
    }

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log('[Web Vitals]', metric);
    }

    // TODO: Send to your analytics service
    // Examples:
    // - Google Analytics: gtag('event', 'web-vitals', { ... })
    // - Custom database: await db.insert({ ... })
    // - Third-party service: await analyticsAPI.send({ ... })

    // For now, just acknowledge receipt
    return res.status(200).json({ 
      success: true,
      message: 'Metric received'
    });
  } catch (error) {
    console.error('[Web Vitals] Error processing metric:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

