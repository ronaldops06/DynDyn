import * as I from '../interfaces/interfaces';
import {DashboardItem} from '../interfaces/interfaces';
import {loadSynchronizationByCreationsDateAndOperation, setLastSynchronization} from "./synchronization.controller";
import {constants} from "../constants";
import {alterPortfolio, loadInternalPortfolio} from "./portfolio.controller";
import {
    deleteInternalBalance,
    deleteInternalBalanceByExternalId,
    insertBalance,
    saveBalances,
    selectAllBalances,
    selectBalanceByBalanceMonthAndYear,
    selectContAllBalances,
    selectDashboardBalanceGroupByMonth,
    updateBalance
} from "../repository/balance.repository";
import {openDatabase} from "../repository/database";
import {
    selectPortfolioByInternalId,
    updatePortfolioAttribute
} from "../repository/portfolio.repository";
import {deleteBalance, getBalances, postBalance, putBalance} from "../services/balance.api";
import moment from "moment/moment";
import {getDate, getUserLoginEncrypt} from "../utils";

export const loadDashboardBalanceGroupByMonth = async (year: number, month: number): Promise<DashboardItem[]> => {
    let login = await getUserLoginEncrypt();
    return await selectDashboardBalanceGroupByMonth(login, year, month);
}

export const loadAllBalanceInternal = async (pageNumber: Number | null): Promise<I.Response> => {
    let response = {} as I.Response;
    let login = await getUserLoginEncrypt();
    
    response.isLogged = true;
    response.data = await selectAllBalances(login, pageNumber as number);
    response.totalPages = await selectContAllBalances(login);

    return response;
}

export const synchronizationAllBalance= async (): Promise<I.Response | null> => {
    console.log("inicio sync balance");
    let synchronization = await loadSynchronizationByCreationsDateAndOperation(null, null, constants.operations.balance);

    let params = `LastSyncDate=${synchronization.ExecutionDate.toISOString()}`;

    let response = await getBalances(params);

    if (response && !response.isLogged)
        return response;

    var balances = response?.data ?? [];

    //Armazena as contas em memória e só irá buscar no banco se não existir nela (array). Isso melhora a performance.
    var portfolios = [] as I.Portfolio[];
    for (const item of balances) {
        if (!portfolios.some(x => x.Id === item.Portfolio.Id))
            portfolios.push(await loadInternalPortfolio(item.Portfolio));

        item.Portfolio = portfolios.find(x => x.Id === item.Portfolio.Id);
    }

    let login = await getUserLoginEncrypt();
    await saveBalances(login, balances);

    if (response?.isConnected)
        await setLastSynchronization(synchronization);
    console.log("fim sync balance");
    return response;
}

export const loadAllBalance = async (pageNumber: Number | null): Promise<I.Response> => {
    let response = await synchronizationAllBalance();
    if (response && !response.isLogged)
        return response;
    
    return response ?? {} as I.Response;
}

export const createBalance = async (balance: I.Balance): Promise<I.Response> => {
    let response = await postBalance(balance);

    if (response && !response.isLogged)
        return response;

    populateInternalFields(balance, response);

    if (response.data !== null) {
        let login = await getUserLoginEncrypt();
        balance = await insertBalance(login, response.data);
    }

    return response;
}

export const alterBalance = async (balance: I.Balance): Promise<I.Response> => {
    let response = await putBalance(balance);
    
    if (response && !response.isLogged)
        return response;

    populateInternalFields(balance, response);

    if (response.data !== null) {
        let login = await getUserLoginEncrypt();
        balance = await updateBalance(login, response.data);
    }

    return response;
}

const populateInternalFields = (balance: I.Balance, response: I.Response) => {
    if (balance.InternalId)
        response.data.InternalId = balance.InternalId;

    if (balance.Portfolio !== null)
        response.data.Portfolio.InternalId = balance.Portfolio.InternalId;
}

export const excludeBalance = async (balanceId: number, balanceInternalId: number): Promise<I.Response> => {
    let response = await deleteBalance(balanceId);

    if (response && !response.isLogged)
        return response;

    if (response.data) {
        await deleteInternalBalance(balanceInternalId);
    }

    return response;
}

/**
 * Valida se algum dos campos alterados requer o recálculo do saldo
 * @param sourceTransaction - Objeto com a transação origem
 * @param destTransaction - Objeto com a transação destino (alterada)
 * @return - Resultado da validação: se "true" indica que é necessário refazer o cálculo; se "false" indica que não é necessário refazer o cálculo.
 */
export const validateNeedRecalculate = (sourceTransaction: I.Transaction | null, destTransaction: I.Transaction | null): boolean => {
    if (sourceTransaction === null || destTransaction === null)
        return true;

    if (sourceTransaction.Operation.Type !== destTransaction.Operation.Type)
        return true;

    if (sourceTransaction.Operation.Salary !== destTransaction.Operation.Salary)
        return true;

    if (sourceTransaction.Consolidated !== destTransaction.Consolidated)
        return true;

    if (moment(sourceTransaction.DataCriacao).valueOf() !== moment(destTransaction.DataCriacao).valueOf())
        return true;

    return JSON.stringify(getImpactSignatures(sourceTransaction)) !==
        JSON.stringify(getImpactSignatures(destTransaction));
}

const getImpactSignatures = (transaction: I.Transaction): string[] =>
    (transaction.Impacts ?? [])
        .map(impact => JSON.stringify([
            impact.ImpactType,
            impact.OperationType,
            impact.Value,
            impact.AppliedToValue,
            impact.IsOrigin,
            impact.Portfolio?.Id ?? impact.Portfolio?.InternalId,
            impact.PortfolioAttribute?.Id ?? impact.PortfolioAttribute?.InternalId
        ]))
        .sort();

type PortfolioAttributeDelta = {
    portfolioInternalId: number;
    portfolioAttributeInternalId: number;
    delta: number;
};

// Legacy deductions had no attribute target and must retain their balance effect.
const isBalanceImpact = (impact: I.TransactionImpact): boolean =>
    impact.AppliedToValue === 1 ||
    (impact.ImpactType === constants.transactionImpactType.deduction.Id &&
        impact.AppliedToValue === 0 &&
        impact.PortfolioAttribute == null);

const validateTransactionImpacts = (transaction: I.Transaction): void => {
    for (const impact of transaction.Impacts ?? []) {
        if (!impact.Portfolio?.InternalId)
            throw new Error(`Impact ${impact.Id} has no locally persisted portfolio.`);

        if (!Number.isFinite(impact.Value) || impact.Value < 0)
            throw new Error(`Impact ${impact.Id} has an invalid value.`);

        if (impact.OperationType !== constants.transactionImpactOperationType.addition.Id &&
            impact.OperationType !== constants.transactionImpactOperationType.subtraction.Id)
            throw new Error(`Impact ${impact.Id} has an invalid operation type.`);

        if (impact.AppliedToValue !== 0 && impact.AppliedToValue !== 1)
            throw new Error(`Impact ${impact.Id} has an invalid AppliedToValue flag.`);

        if (impact.AppliedToValue === 0 && !isBalanceImpact(impact)) {
            const portfolioAttribute = impact.Portfolio.Attributes?.find(
                item => item.InternalId === impact.PortfolioAttribute?.InternalId
            );
            if (!portfolioAttribute ||
                portfolioAttribute.Attribute.DataType !== constants.attributeDataType.number.Id) {
                throw new Error(`Impact ${impact.Id} must reference a numeric attribute of its portfolio.`);
            }
        }
    }
};

const validateTransferBalances = (
    transaction: I.Transaction
): asserts transaction is I.Transaction & {DestinationPortfolio: I.Portfolio} => {
    if (!Number.isFinite(transaction.Value) || transaction.Value <= 0)
        throw new Error(`Transfer transaction ${transaction.Id} has an invalid value.`);

    if (!transaction.Portfolio?.InternalId)
        throw new Error(`Transfer transaction ${transaction.Id} has no locally persisted source portfolio.`);

    if (!transaction.DestinationPortfolio?.InternalId)
        throw new Error(`Transfer transaction ${transaction.Id} has no locally persisted destination portfolio.`);

    if (transaction.Portfolio.InternalId === transaction.DestinationPortfolio.InternalId)
        throw new Error(`Transfer transaction ${transaction.Id} cannot use the same source and destination portfolio.`);
};

const validateTransactionForBalance = (transaction: I.Transaction): void => {
    if (transaction.Operation.Type === constants.operationType.transfer.Id)
        validateTransferBalances(transaction);
    else
        validateTransactionImpacts(transaction);
};

const applyImpactToBalance = async ( transaction: I.Transaction,
                                                                     impact: I.TransactionImpact,
                                                                     reverse: boolean,
                                                                     executeSync: boolean) => {


    const isAddition = impact.OperationType === constants.transactionImpactOperationType.addition.Id;
    const calculateBalance: I.CalculateBalance = {
        Year: moment(transaction.DataCriacao).year(),
        Month: moment(transaction.DataCriacao).month(),
        OperationType: transaction.Operation.Type,
        Salary: transaction.Operation.Salary,
        Value: impact.Value * (reverse ? -1 : 1),
        Portfolio: impact.Portfolio,
        CalculateBalanceType: isAddition
            ? constants.calculateBalanceType.inflow
            : constants.calculateBalanceType.outflow
    };

    await balanceCalculation(calculateBalance, executeSync);
};

const addPortfolioAttributeDelta = (
    deltas: Map<string, PortfolioAttributeDelta>,
    impact: I.TransactionImpact,
    reverse: boolean
) => {
    const portfolioInternalId = impact.Portfolio.InternalId;
    const portfolioAttributeInternalId = impact.PortfolioAttribute.InternalId;
    const direction = impact.OperationType === constants.transactionImpactOperationType.addition.Id ? 1 : -1;
    const delta = impact.Value * direction * (reverse ? -1 : 1);
    const key = `${portfolioInternalId}:${portfolioAttributeInternalId}`;
    const existing = deltas.get(key);

    deltas.set(key, {
        portfolioInternalId,
        portfolioAttributeInternalId,
        delta: (existing?.delta ?? 0) + delta
    });
};

const applyTransactionImpacts = async (transaction: I.Transaction,
                                                                       reverse: boolean,
                                                                       executeSync: boolean,
                                                                       attributeDeltas: Map<string, PortfolioAttributeDelta>) => {

    if (transaction.Operation.Type === constants.operationType.transfer.Id) {
        validateTransferBalances(transaction);

        await applyImpactToBalance(transaction, {
            InternalId: 0,
            Id: 0,
            Value: transaction.Value,
            Portfolio: transaction.Portfolio,
            PortfolioAttribute: null,
            ImpactType: constants.transactionImpactType.deduction.Id,
            OperationType: constants.transactionImpactOperationType.subtraction.Id,
            AppliedToValue: 1,
            IsOrigin: 1
        }, reverse, executeSync);

        await applyImpactToBalance(transaction, {
            InternalId: 0,
            Id: 0,
            Value: transaction.Value,
            Portfolio: transaction.DestinationPortfolio,
            PortfolioAttribute: null,
            ImpactType: constants.transactionImpactType.deduction.Id,
            OperationType: constants.transactionImpactOperationType.addition.Id,
            AppliedToValue: 1,
            IsOrigin: 0
        }, reverse, executeSync);
        return;
    }

    validateTransactionImpacts(transaction);

    for (const impact of transaction.Impacts ?? []) {
        if (isBalanceImpact(impact)) {
            await applyImpactToBalance(transaction, impact, reverse, executeSync);
        } else {
            addPortfolioAttributeDelta(attributeDeltas, impact, reverse);
        }
    }
};

const applyPortfolioAttributeDeltas = async (
    deltas: Map<string, PortfolioAttributeDelta>,
    executeSync: boolean
) => {
    const nonZeroDeltas = Array.from(deltas.values()).filter(item => item.delta !== 0);
    if (nonZeroDeltas.length === 0)
        return;

    const login = await getUserLoginEncrypt();
    const deltasByPortfolio = new Map<number, PortfolioAttributeDelta[]>();
    for (const delta of nonZeroDeltas) {
        const portfolioDeltas = deltasByPortfolio.get(delta.portfolioInternalId) ?? [];
        portfolioDeltas.push(delta);
        deltasByPortfolio.set(delta.portfolioInternalId, portfolioDeltas);
    }

    for (const [portfolioInternalId, portfolioDeltas] of Array.from(deltasByPortfolio.entries())) {
        const portfolio = await selectPortfolioByInternalId(login, portfolioInternalId);
        if (!portfolio)
            throw new Error(`Portfolio ${portfolioInternalId} was not found locally.`);

        const updatedAttributes: I.PortfolioAttribute[] = [];
        for (const delta of portfolioDeltas) {
            const attribute = portfolio.Attributes?.find(
                item => item.InternalId === delta.portfolioAttributeInternalId
            );
            if (!attribute)
                throw new Error(`Portfolio attribute ${delta.portfolioAttributeInternalId} was not found locally.`);

            attribute.ValueNumber = Math.round(((attribute.ValueNumber ?? 0) + delta.delta) * 100) / 100;
            attribute.ActionType = constants.portfolioActionType.calculated.Id;
            attribute.DataAlteracao = getDate();
            updatedAttributes.push(attribute);
        }

        portfolio.DataAlteracao = getDate();
        if (executeSync) {
            const response =             await alterPortfolio(portfolio);
            if (!response?.success || response.data == null)
                throw new Error(response?.error ?? `Could not synchronize portfolio ${portfolio.Id}.`);
        } else {
            const database = await openDatabase();
            for (const attribute of updatedAttributes)
                await updatePortfolioAttribute(attribute, database);
        }
    }
};

export const calculateBalanceByTransactionFromUpdate = async (
    sourceTransaction: I.Transaction | null,
    destTransaction: I.Transaction | null
) => {
    if (!validateNeedRecalculate(sourceTransaction, destTransaction))
        return;

    if (sourceTransaction?.Consolidated)
        validateTransactionForBalance(sourceTransaction);
    if (destTransaction?.Consolidated)
        validateTransactionForBalance(destTransaction);

    const attributeDeltas = new Map<string, PortfolioAttributeDelta>();
    if (sourceTransaction !== null && sourceTransaction.Consolidated) {
        await applyTransactionImpacts(sourceTransaction, true, true, attributeDeltas);
    }

    if (destTransaction !== null && destTransaction.Consolidated)
        await applyTransactionImpacts(destTransaction, false, true, attributeDeltas);

    await applyPortfolioAttributeDeltas(attributeDeltas, true);
}

export const calculateBalanceByTransaction = async (transaction: I.Transaction, executeSync: boolean) => {
    const attributeDeltas = new Map<string, PortfolioAttributeDelta>();
    await applyTransactionImpacts(transaction, false, executeSync, attributeDeltas);
    await applyPortfolioAttributeDeltas(attributeDeltas, executeSync);
}

export const balanceCalculation = async (calculateBalance: I.CalculateBalance, executeSync: boolean) => {
    let login = await getUserLoginEncrypt();
    let balance = await selectBalanceByBalanceMonthAndYear(login, calculateBalance.Portfolio.InternalId, calculateBalance.Month, calculateBalance.Year);

    if (balance === undefined) {
        balance = {} as I.Balance;
        balance.Id = 0;
        balance.Value = 0;
        balance.Inflow = 0;
        balance.Outflow = 0;
        balance.SalaryCredit = 0;
        balance.SalaryDebit = 0;
        balance.Credit = 0;
        balance.Debit = 0;
        balance.Dividends = 0;
        balance.Income = 0;
        balance.Valuation = 0;
        balance.Month = calculateBalance.Month;
        balance.Year = calculateBalance.Year;
    }

    balance.Portfolio = calculateBalance.Portfolio;
    
    //Credit: Tudo que entra desconsiderando transferência e salário 
    //Debit: Tudo que sai desconsiderando transferência e salário 
    //SalaryCredit: Tudo que entra referente a salário
    //SalaryDebit: Tudo que sai referente a salário
    //Inflow: Tudo que entra, considerando salário, transferência e todo o resto
    //Outflow: Tudo que sai, considerando salário, transferência e todo o resto
    //Value: Quanto sobra, resultado do cálculo (Inflow - Outflow)
    //Valuation: 

    if (calculateBalance.CalculateBalanceType === constants.calculateBalanceType.inflow) {
        balance.Value += calculateBalance.Value;
        balance.Inflow += calculateBalance.Value;
        
        if (calculateBalance.Salary)
            balance.SalaryCredit += calculateBalance.Value;
        else if (calculateBalance.OperationType !== constants.operationType.transfer.Id)
            balance.Credit += calculateBalance.Value;
    } else if (calculateBalance.CalculateBalanceType === constants.calculateBalanceType.outflow) {
        balance.Value -= calculateBalance.Value;
        balance.Outflow += calculateBalance.Value;

        if (calculateBalance.Salary)
            balance.SalaryDebit += calculateBalance.Value;
        else if (calculateBalance.OperationType !== constants.operationType.transfer.Id)
            balance.Debit += calculateBalance.Value;
    }
    
    if (balance.InternalId === undefined ) {
        if (executeSync)
            await createBalance(balance);
        else
            await insertBalance(login, balance);
    } else {
        if (executeSync)
            await alterBalance(balance);
        else
            await updateBalance(login, balance);
    }
}

export const processActionBalance = async (operation: string, id: number) => {
    let login = await getUserLoginEncrypt();

    if (operation === constants.acao.delete)
        await deleteInternalBalanceByExternalId(login, id);
}