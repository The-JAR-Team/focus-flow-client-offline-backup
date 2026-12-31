import Segmented from './Segmented';

const LANGUAGES = [['English', 'English'], ['Hebrew', 'עברית']];

/** `has(language)` says whether there is anything to show in it. */
function LanguagePicker({ value, onChange, has }) {
  return (
    <Segmented
      label="Language"
      options={LANGUAGES.map(([id, label]) => ({ id, label, disabled: !has(id) }))}
      value={value}
      onChange={onChange}
    />
  );
}

export default LanguagePicker;
