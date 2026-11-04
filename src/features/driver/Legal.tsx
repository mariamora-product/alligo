import { BackLink, PageHeading } from './layout';

/** Short, plain-language legal pages, as any insurer's app has. Content is illustrative. */
export function Legal({ page }: { page: 'privacy' | 'terms' }) {
  return (
    <>
      <BackLink to="/driver">Home</BackLink>
      {page === 'privacy' ? (
        <>
          <PageHeading>Privacy</PageHeading>
          <div className="flex flex-col gap-4 text-[15px]">
            <p>Solana Mutual uses your data to provide the roadside assistance included in your policy.</p>
            <p><strong>What we use.</strong> Your location, what you tell us about the problem, any photos you choose to add and your contact phone number.</p>
            <p><strong>Who sees it.</strong> The Solana Mutual assistance team and the provider coming to help you, only what they need to reach you.</p>
            <p><strong>How long.</strong> Your location stops being used when the service ends. The rest is kept as insurance regulations require.</p>
            <p><strong>Your rights.</strong> You can ask to access, correct or delete your data from your customer area.</p>
          </div>
        </>
      ) : (
        <>
          <PageHeading>Terms of service</PageHeading>
          <div className="flex flex-col gap-4 text-[15px]">
            <p>Roadside assistance is included in your Solana Mutual policy, within the cover and limits it sets out.</p>
            <p>The times you see in the app are estimates and may change with traffic, weather or provider availability.</p>
            <p>In an emergency with injuries or danger on the road, always call 112.</p>
          </div>
        </>
      )}
    </>
  );
}
