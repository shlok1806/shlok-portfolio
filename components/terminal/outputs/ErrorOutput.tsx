export function ErrorOutput({ command }: { command: string }) {
  return <p className="text-destructive">bash: {command}: command not found</p>;
}
