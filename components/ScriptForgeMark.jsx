export default function ScriptForgeMark({ className = "h-5 w-5" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 800 800"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M300 0H700A100 100 0 0 1 800 100V300H400V150A50 50 0 0 0 300 150V400H700V700A100 100 0 0 1 600 800H100A100 100 0 0 1 0 700V500H100V650A50 50 0 0 0 200 650V100A100 100 0 0 1 300 0Z" />
    </svg>
  );
}
