import { Box, Card, CardContent, Container, Grid, Typography } from '@mui/material';
import { publicPricingContent, type PublicClaimsCheck } from './pricing-content';

/** Synchronous server rendering; absent or refused claims produce no offer markup. */
export default function PricingOffer(check?: PublicClaimsCheck) {
  const content = publicPricingContent(check);
  if (!content) return null;

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 6, md: 10 } }}>
      <Typography variant="h1" sx={{ mb: 2 }}>Pricing</Typography>
      <Typography sx={{ mb: 1 }}>{content.version}</Typography>
      <Typography sx={{ mb: 4 }}>{content.basis}</Typography>
      <Grid container spacing={3}>
        {content.regions.map((region) => (
          <Grid key={region.id} size={{ xs: 12, md: 4 }}>
            <Card component="section" aria-labelledby={`pricing-${region.id}`} variant="outlined" sx={{ height: '100%' }}>
              <CardContent>
                <Typography variant="h2" id={`pricing-${region.id}`} sx={{ fontSize: '1.5rem', mb: 2 }}>
                  {region.label}
                </Typography>
                <Typography sx={{ mb: 2 }}>{region.price}</Typography>
                <Typography>{region.minimum}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
      <Box component="ul" sx={{ mt: 4, pl: 3 }}>
        {content.terms.map((term) => <Typography component="li" key={term}>{term}</Typography>)}
      </Box>
    </Container>
  );
}
