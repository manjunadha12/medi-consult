/**
 * Risk Profiling & Stratification Engine
 */
export function calculateRiskLevel(structuredResults, relationshipPatterns = []) {
  const criticalCount = structuredResults.filter(r => r.severity === 'critical').length;
  const abnormalCount = structuredResults.filter(r => r.severity === 'abnormal').length;

  if (criticalCount > 0 || abnormalCount >= 3) return 'High';
  if (abnormalCount >= 1 || relationshipPatterns.length > 0) return 'Moderate';
  return 'Low';
}

export default calculateRiskLevel;
