export const formatCurrency = (value) => {
  const num = Number(value || 0);
  return `Rs. ${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};

export const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB");
};

export const getInitials = (name) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return String(name || "AS").slice(0, 2).toUpperCase();
};

export const nodeMatchesQuery = (node, query) => {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return false;
  return (
    String(node.associateCode || "").toLowerCase().includes(q) ||
    String(node.name || "").toLowerCase().includes(q) ||
    String(node.sponsorCode || "").toLowerCase().includes(q) ||
    String(node.sponsorName || "").toLowerCase().includes(q) ||
    String(node.designation || "").toLowerCase().includes(q) ||
    String(node.mobileNo || "").toLowerCase().includes(q)
  );
};

export const collectSubtreeMatchCodes = (node, query) => {
  const q = String(query || "").trim().toLowerCase();
  const matched = new Set();
  const ancestorsOfMatch = new Set();

  if (!q || !node) return { matched, ancestorsOfMatch };

  const dfs = (curr) => {
    const selfMatch = nodeMatchesQuery(curr, q);
    if (selfMatch) matched.add(curr.associateCode);

    let childMatched = false;
    for (const child of curr.children || []) {
      if (dfs(child)) childMatched = true;
    }

    if (childMatched) {
      ancestorsOfMatch.add(curr.associateCode);
    }
    return selfMatch || childMatched;
  };

  dfs(node);
  return { matched, ancestorsOfMatch };
};

export const flattenTreeByDepth = (treeNode) => {
  const levelMap = new Map();
  const walk = (nodes) => {
    for (const node of nodes || []) {
      const depth = Number(node.depth || 1);
      if (!levelMap.has(depth)) levelMap.set(depth, []);
      levelMap.get(depth).push(node);
      if (Array.isArray(node.children) && node.children.length > 0) {
        walk(node.children);
      }
    }
  };
  walk(treeNode?.children || []);
  return Array.from(levelMap.entries()).sort((a, b) => a[0] - b[0]);
};
