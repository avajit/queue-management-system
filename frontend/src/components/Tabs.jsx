export default function Tabs({ tabs, active, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            className="tab"
            onClick={() => onChange(tab.id)}
          >
            <span>{tab.label}</span>
            <span className="badge num">{tab.count}</span>
          </button>
        );
      })}
    </div>
  );
}
