import {constants} from "../../constants";
import {Portfolio, TransactionImpact} from "../../interfaces/interfaces";

export const getDeductionTypeByOperationType = (operationType: number) => {
    if (operationType === constants.operationType.revenue.Id) {
        return constants.transactionImpactOperationType.addition;
    } else if (operationType === constants.operationType.expense.Id ||
        operationType === constants.operationType.transfer.Id) {
        return constants.transactionImpactOperationType.subtraction;
    }

    throw new Error(`Unsupported transaction operation type: ${operationType}`);
}

export const findTransactionImpactIndex = (
    impacts: TransactionImpact[],
    impact: TransactionImpact,
    originalImpact?: TransactionImpact
): number => {
    const target = originalImpact ?? impact;

    if (target.InternalId > 0) {
        const index = impacts.findIndex(item => item.InternalId === target.InternalId);
        if (index >= 0)
            return index;
    }

    if (target.Id > 0) {
        const index = impacts.findIndex(item => item.Id === target.Id);
        if (index >= 0)
            return index;
    }

    if (originalImpact) {
        const index = impacts.indexOf(originalImpact);
        if (index >= 0)
            return index;
    }

    return impacts.findIndex(item => impact.PortfolioAttribute
        ? item.PortfolioAttribute?.Attribute.InternalId === impact.PortfolioAttribute.Attribute.InternalId
        : !item.PortfolioAttribute && item.Portfolio.InternalId === impact.Portfolio.InternalId);
};

export const ensureTransactionImpacts = (
    impacts: TransactionImpact[] | null | undefined,
    value: number,
    operationType: number,
    sourcePortfolio: Portfolio | null | undefined,
    destinationPortfolio: Portfolio | null | undefined,
    previousSourcePortfolio?: Portfolio | null,
    previousDestinationPortfolio?: Portfolio | null
): TransactionImpact[] => {
    if (!sourcePortfolio)
        throw new Error("A source portfolio is required to create transaction impacts.");

    const result = (impacts ?? []).map(impact => ({...impact}));
    const deductionType = constants.transactionImpactType.deduction.Id;
    const addition = constants.transactionImpactOperationType.addition.Id;
    const subtraction = constants.transactionImpactOperationType.subtraction.Id;
    const markOriginImpacts = () => {
        for (const impact of result) {
            impact.IsOrigin = impact.Portfolio?.Id === sourcePortfolio.Id ? 1 : 0;
        }
    };

    if (operationType === constants.operationType.transfer.Id) {
        if (!destinationPortfolio)
            throw new Error("A destination portfolio is required for transfers.");

        const sourceImpact = result.find(impact =>
            impact.OperationType === subtraction &&
            impact.Portfolio?.Id === sourcePortfolio.Id
        ) ?? result.find(impact =>
            impact.OperationType === subtraction &&
            previousSourcePortfolio != null &&
            impact.Portfolio?.Id === previousSourcePortfolio.Id
        );

        if (sourceImpact) {
            sourceImpact.Value = value;
            sourceImpact.Portfolio = sourcePortfolio;
            sourceImpact.PortfolioAttribute = null;
            sourceImpact.ImpactType = deductionType;
            sourceImpact.OperationType = subtraction;
            sourceImpact.AppliedToValue = 1;
            sourceImpact.IsOrigin = 1;
        } else {
            result.push({
                InternalId: 0,
                Id: 0,
                Value: value,
                Portfolio: sourcePortfolio,
                PortfolioAttribute: null,
                ImpactType: deductionType,
                OperationType: subtraction,
                AppliedToValue: 1,
                IsOrigin: 1
            });
        }

        const destinationImpact = result.find(impact =>
            impact.Portfolio?.Id === destinationPortfolio.Id &&
            impact.OperationType === addition
        ) ?? result.find(impact =>
            previousDestinationPortfolio != null &&
            impact.Portfolio?.Id === previousDestinationPortfolio.Id &&
            impact.OperationType === addition
        );

        if (destinationImpact) {
            destinationImpact.Value = value;
            destinationImpact.ImpactType = deductionType;
            destinationImpact.Portfolio = destinationPortfolio;
            destinationImpact.PortfolioAttribute = null;
            destinationImpact.IsOrigin = 0;
        } else {
            result.push({
                InternalId: 0,
                Id: 0,
                Value: value,
                Portfolio: destinationPortfolio,
                PortfolioAttribute: null,
                ImpactType: deductionType,
                OperationType: addition,
                AppliedToValue: 1,
                IsOrigin: 0
            });
        }

        markOriginImpacts();
        return result;
    }

    const operation = getDeductionTypeByOperationType(operationType);
    const deductions = result.filter(impact => impact.ImpactType === deductionType);

    if (deductions.length === 0) {
        result.push({
            InternalId: 0,
            Id: 0,
            Value: value,
            Portfolio: sourcePortfolio,
            PortfolioAttribute: null,
            ImpactType: deductionType,
            OperationType: operation.Id,
            AppliedToValue: 1,
            IsOrigin: 1
        });
    } else {
        const primaryDeduction = deductions.find(impact =>
            previousSourcePortfolio != null &&
            impact.Portfolio?.Id === previousSourcePortfolio.Id
        ) ?? (deductions.length === 1 ? deductions[0] : undefined);

        for (const deduction of deductions) {
            if (deduction === primaryDeduction) {
                deduction.Value = deductions.length === 1 ? value : deduction.Value;
                deduction.Portfolio = sourcePortfolio;
            }

            deduction.OperationType = operation.Id;
            deduction.AppliedToValue = 1;
            deduction.PortfolioAttribute = null;
            deduction.ImpactType = deductionType;
        }
    }

    markOriginImpacts();
    return result;
};