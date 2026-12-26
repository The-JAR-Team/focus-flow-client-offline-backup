import { PERMISSIONS } from '../config/permissions';

function PermissionPicker({ value, onChange, groupClass, buttonClass }) {
  return (
    <div className={groupClass}>
      {PERMISSIONS.map(({ id, icon, label }) => (
        <button
          key={id}
          type="button"
          className={`${buttonClass} ${value === id ? 'active' : ''}`}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          <span className="permission-icon">{icon}</span>
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

export default PermissionPicker;
