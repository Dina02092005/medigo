export default function AdminFinancialsPage({ navigate }: { navigate: (page: string) => void }) {
  const sections = [
    { title: 'Transactions', description: 'Review payment activity and order transaction records.', action: 'View transactions', page: 'Transactions' },
    { title: 'Pharmacy settlements', description: 'Record and review payments owed to pharmacies.', action: 'Manage settlements', page: 'Pharmacy Settlements' },
    { title: 'Delivery settlements', description: 'Review delivery earnings and payout batches.', action: 'Manage payouts', page: 'Delivery Settlements' },
    { title: 'Refunds and cancellations', description: 'Review cancelled orders and record refund outcomes.', action: 'Review refunds', page: 'Refunds' },
  ];
  return <section className="workspace">
    <header className="support-section-heading"><p>Choose a financial workflow to continue.</p></header>
    <div className="admin-partner-operation-cards financial-workflow-cards">
      {sections.map((section) => <button key={section.page} type="button" className="admin-partner-operation-card" onClick={() => navigate(section.page)}>
        <span className="admin-partner-operation-copy"><strong>{section.title}</strong><small>{section.description}</small></span>
        <span className="admin-partner-operation-action">{section.action} <span aria-hidden="true">→</span></span>
      </button>)}
    </div>
  </section>;
}
