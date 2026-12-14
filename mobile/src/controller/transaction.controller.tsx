import Moment from 'moment';
import {constants} from '../constants';
import * as I from '../interfaces/interfaces';
import {DashboardItem} from '../interfaces/interfaces';
import {
    deleteInternalTransaction,
    deleteInternalTransactionByExternalId,
    insertTransaction,
    selectAllTransactions,
    selectAllTransactionsView,
    selectContAll,
    selectDashboardTransactionGroupByMonthAndCategory,
    selectDashboardTransactionsByMonth,
    selectTransactionById,
    selectTransactionByInternalId,
    selectTransactionInternalIdByExternalId,
    selectTransactionsByOperationInternalId,
    selectTransactionsTotals,
    updateTransaction
} from '../repository/transaction.repository';
import {
    deleteTransaction,
    getTransactions,
    postRecurringTransactions,
    postTransaction,
    putTransaction
} from '../services/transactions.api';
import {loadInternalPortfolio} from './portfolio.controller';
import {loadInternalOperation} from './operation.controller';
import {loadSynchronizationByCreationsDateAndOperation, setLastSynchronization} from './synchronization.controller';
import {calculateBalanceByTransactionFromUpdate} from "./balance.controller";
import {getUserLoginEncrypt} from "../utils";
import {selectTotalizerRoleByCode} from "../repository/totalizer.role.repository";
import {calculateTotals} from "./calculate.totalizer";

interface TransactionResolutionCache {
    operations: Map<number, Promise<I.Operation>>;
    portfolios: Map<number, Promise<I.Portfolio>>;
    transactions: Map<number, Promise<I.Transaction>>;
}

const createTransactionResolutionCache = (): TransactionResolutionCache => ({
    operations: new Map(),
    portfolios: new Map(),
    transactions: new Map()
});

const loadCachedEntity = <T,>(
    cache: Map<number, Promise<T>>,
    id: number,
    load: () => Promise<T>
): Promise<T> => {
    const cached = cache.get(id);
    if (cached)
        return cached;

    const pending = load();
    cache.set(id, pending);
    return pending;
};

const resolveTransactionImpacts = async (
    transaction: I.Transaction,
    cache?: TransactionResolutionCache
) => {
    for (const impact of transaction.Impacts ?? []) {
        let portfolio = impact.Portfolio;
        if (!portfolio) {
            throw new Error(`Transaction impact ${impact.Id} does not include a portfolio.`);
        }

        if (!portfolio.InternalId) {
            portfolio = cache
                ? await loadCachedEntity(
                    cache.portfolios,
                    portfolio.Id,
                    () => loadInternalPortfolio(portfolio)
                )
                : await loadInternalPortfolio(portfolio);
            impact.Portfolio = portfolio;
        }

        if (!portfolio.InternalId) {
            throw new Error(`Portfolio ${portfolio.Id} for transaction impact ${impact.Id} was not persisted locally.`);
        }

        if (impact.PortfolioAttribute && !impact.PortfolioAttribute.InternalId) {
            const portfolioAttributeId = impact.PortfolioAttribute.Id;
            const portfolioAttribute = portfolio.Attributes?.find(
                attribute => attribute.Id === portfolioAttributeId
            );
            if (!portfolioAttribute) {
                throw new Error(
                    `Portfolio attribute ${portfolioAttributeId} for portfolio ${portfolio.Id} was not found locally.`
                );
            }

            impact.PortfolioAttribute = portfolioAttribute;
        }
    }
};

/**
 * Método responsável por retornar a transação persistida internamente para ser utilizada como referência.
 * Se a transação ainda não estiver persistida irá criar.
 * Não é de responsabilidade deste método gerenciar a persistência da transação, somente assegurar a existência interna para 
 * referência nas entidades mães.
 * @async
 * @param {I.Transaction} transaction - Objeto de transação externo
 * @returns {Promise<I.Transaction>} - Promisse com o objeto da transação interno
 */
export const loadInternalTransaction = (
    transaction: I.Transaction,
    cache?: TransactionResolutionCache
): Promise<I.Transaction> => {
    if (cache) {
        const cached = cache.transactions.get(transaction.Id);
        if (cached)
            return cached;
    }

    const pending = (async (): Promise<I.Transaction> => {
        let login = await getUserLoginEncrypt();
        transaction = await selectTransactionById(login, transaction.Id) ?? transaction;

        transaction.Operation = cache
            ? await loadCachedEntity(cache.operations, transaction.Operation.Id, () => loadInternalOperation(transaction.Operation))
            : await loadInternalOperation(transaction.Operation);
        transaction.Portfolio = cache
            ? await loadCachedEntity(cache.portfolios, transaction.Portfolio.Id, () => loadInternalPortfolio(transaction.Portfolio))
            : await loadInternalPortfolio(transaction.Portfolio);

        const destinationPortfolio = transaction.DestinationPortfolio;
        if (destinationPortfolio !== null) {
            transaction.DestinationPortfolio = cache
                ? await loadCachedEntity(cache.portfolios, destinationPortfolio.Id, () => loadInternalPortfolio(destinationPortfolio))
                : await loadInternalPortfolio(destinationPortfolio);
        }

        if (transaction.ParentTransaction !== null)
            transaction.ParentTransaction = await loadInternalTransaction(transaction.ParentTransaction, cache);

        let internalTransaction = await selectTransactionById(login, transaction.Id);

        if (internalTransaction === undefined) {
            await resolveTransactionImpacts(transaction, cache);
            internalTransaction = await insertTransaction(login, transaction);
        }

        return internalTransaction;
    })();

    if (cache)
        cache.transactions.set(transaction.Id, pending);

    return pending;
}

export const loadDashboardTransactionFromCategory = async (dateInicio: Date, dateFim: Date, operationType: number): Promise<DashboardItem[]> => {
    let login = await getUserLoginEncrypt();
    return await selectDashboardTransactionGroupByMonthAndCategory(login, dateInicio, dateFim, operationType);
}

export const loadDashboardTransactionsByMonth = async (
    dateInicio: Date,
    dateFim: Date
): Promise<I.DashboardMonthlyTransaction[]> => {
    const login = await getUserLoginEncrypt();
    const startMonth = Moment(dateInicio).startOf('month');
    const endMonth = Moment(dateFim).startOf('month');
    const monthlyTotals = await selectDashboardTransactionsByMonth(
        login,
        startMonth.toDate(),
        endMonth.clone().endOf('month').toDate()
    );
    const totalsByMonth = new Map<string, I.DashboardMonthlyTransaction>();
    for (const item of monthlyTotals) {
        totalsByMonth.set(item.Label, item);
    }

    const result: I.DashboardMonthlyTransaction[] = [];

    for (
        const month = startMonth.clone();
        month.isSameOrBefore(endMonth, 'month');
        month.add(1, 'month')
    ) {
        const label = month.format('YYYY-MM');
        const totals = totalsByMonth.get(label);
        result.push({
            Label: label,
            Revenue: totals?.Revenue ?? 0,
            Expense: totals?.Expense ?? 0
        });
    }

    return result;
}

export const loadAllTransactionsInternal = async (mountDateInicio: Date, mountDateFim: Date, pageNumber: Number): Promise<I.Response> => {
    let responseTransactions = {} as I.Response;

    let login = await getUserLoginEncrypt();
    responseTransactions.isLogged = true;
    responseTransactions.data = await selectAllTransactions(login, mountDateInicio, mountDateFim, pageNumber as number);
    let totalRecords = await selectContAll(login, mountDateInicio, mountDateFim);
    
    responseTransactions.totalPages = Math.ceil(totalRecords / constants.pageSize);

    return responseTransactions;
}

export const loadAllTransactionsViewInternal = async (
    mountDateInicio: Date,
    mountDateFim: Date,
    pageNumber: number
): Promise<I.Response> => {
    let responseTransactions = {} as I.Response;

    let login = await getUserLoginEncrypt();
    responseTransactions.isLogged = true;
    responseTransactions.data = await selectAllTransactionsView(login, mountDateInicio, mountDateFim, pageNumber);
    let totalRecords = await selectContAll(login, mountDateInicio, mountDateFim);

    responseTransactions.totalPages = Math.ceil(totalRecords / constants.pageSize);

    return responseTransactions;
}

export const loadTransactionByInternalId = async (internalId: number): Promise<I.Transaction | undefined> => {
    let login = await getUserLoginEncrypt();
    return await selectTransactionByInternalId(login, internalId);
}

export const loadTransactionsByOperationInternalId = async (
    operationInternalId: number,
    onlyLast: boolean = false
): Promise<I.Transaction[]> => {
    let login = await getUserLoginEncrypt();
    return await selectTransactionsByOperationInternalId(login, operationInternalId, onlyLast);
}

export const synchronizationAllOTransaction = async (mountDateInicio: Date | null, mountDateFim: Date | null): Promise<I.Response | null> => {
    let synchronization = await loadSynchronizationByCreationsDateAndOperation(mountDateInicio, mountDateFim, constants.operations.transaction);
    const lastSyncDate = synchronization.ExecutionDate.toISOString();

    const params = [
        mountDateInicio ? `DataCriacaoInicio=${mountDateInicio.toISOString()}` : null,
        mountDateFim ? `DataCriacaoFim=${mountDateFim.toISOString()}` : null,
        `LastSyncDate=${lastSyncDate}`
    ].filter(Boolean).join('&');
    let response = await getTransactions(params);

    if (response && !response.isLogged) {
        return response;
    }

    let transactions = response?.data ?? [];

    let login = await getUserLoginEncrypt();

    const resolutionCache = createTransactionResolutionCache();

    for (const item of transactions) {
        item.Operation = await loadCachedEntity(
            resolutionCache.operations,
            item.Operation.Id,
            () => loadInternalOperation(item.Operation)
        );

        item.Portfolio = await loadCachedEntity(
            resolutionCache.portfolios,
            item.Portfolio.Id,
            () => loadInternalPortfolio(item.Portfolio)
        );

        if (item.DestinationPortfolio !== undefined && item.DestinationPortfolio !== null) {
            const destinationPortfolio = item.DestinationPortfolio;
            item.DestinationPortfolio = await loadCachedEntity(
                resolutionCache.portfolios,
                destinationPortfolio.Id,
                () => loadInternalPortfolio(destinationPortfolio)
            );
        }

        if (item.ParentTransaction !== undefined && item.ParentTransaction !== null) {
            item.ParentTransaction = await loadInternalTransaction(item.ParentTransaction, resolutionCache);
        }

        await resolveTransactionImpacts(item, resolutionCache);

        let transactionInternalId = await selectTransactionInternalIdByExternalId(login, item.Id);

        if (transactionInternalId === undefined) {
            await insertTransaction(login, item);
        } else {
            item.InternalId = transactionInternalId;
            await updateTransaction(item);
        }
    }

    if (response?.isConnected) {
        await setLastSynchronization(synchronization);
    }

    return response;
}

export const loadAndPersistAll = async (mountDateInicio: Date, mountDateFim: Date, pageNumber: Number): Promise<I.Response> => {

    let response = await synchronizationAllOTransaction(mountDateInicio, mountDateFim);
    if (response && !response.isLogged)
        return response;
    
    return await loadAllTransactionsInternal(mountDateInicio, mountDateFim, pageNumber);
}

export const loadAndPersistAllView = async (
    mountDateInicio: Date,
    mountDateFim: Date,
    pageNumber: number
): Promise<I.Response> => {
    let response = await synchronizationAllOTransaction(mountDateInicio, mountDateFim);
    if (response && !response.isLogged)
        return response;

    const page = await loadAllTransactionsViewInternal(mountDateInicio, mountDateFim, pageNumber);
    return page;
}

export const loadTotalsTransactions = async (mountDateInicio: Date, mountDateFim: Date, expandSalary: boolean, consolidated: boolean | null = null): Promise<I.TransactionTotals> => {
    
    let login = await getUserLoginEncrypt();
    let totals = await selectTransactionsTotals(login, mountDateInicio, mountDateFim, consolidated);
    
    if (expandSalary){
        totals.Credit += totals.CreditSalary;
        totals.Debit += totals.DebitSalary;
    } else {
        totals.Credit += (totals.CreditSalary - totals.DebitSalary);
    }
    
    totals.CreditTotal = totals.Credit;
    totals.DebitTotal = totals.Debit;
    
    return totals;
}

export const generateTotalsTransactions = async (
    transactions: I.Transaction[] | I.TransactionView[],
    totalizerCode: string
): Promise<I.TransactionTotals> => {
    if (transactions.length === 0)
        return I.TransactionTotals = {} as I.TransactionTotals;

    let login = await getUserLoginEncrypt();
    let totalizerRoles = await selectTotalizerRoleByCode(login, totalizerCode);

    return calculateTotals(transactions, totalizerRoles);
}

export const createTransaction = async (transaction: I.Transaction): Promise<I.Response> => {
    let response = await postTransaction(transaction);

    if (response && !response.isLogged)
        return response;

    if (!response.success || response.data == null)
        return response;

    populateInternalFields(transaction, response);

    if (transaction.Operation.InternalId === undefined)
        transaction.Operation = await loadInternalOperation(response.data.Operation);

    if (response.data !== null){
        await resolveTransactionImpacts(response.data);
        let login = await getUserLoginEncrypt();
        transaction = await insertTransaction(login, response.data);
    }

    await calculateBalanceByTransactionFromUpdate(null, transaction);

    return response;
}

export const alterTransaction = async (sourceTransaction: I.Transaction, transaction: I.Transaction): Promise<I.Response> => {
    
    let response = await putTransaction(transaction);
    if (response && (!response.isLogged || !response.data))
        return response;
    
    populateInternalFields(transaction, response);

    if (transaction.Operation.InternalId === undefined)
        transaction.Operation = await loadInternalOperation(transaction.Operation);

    if (response.data !== null){
        await resolveTransactionImpacts(response.data);
        transaction = await updateTransaction(response.data);
        await calculateBalanceByTransactionFromUpdate(sourceTransaction, transaction);
    }

    return response;
}

const populateInternalFields = (transaction: I.Transaction, response: I.Response) => {
    if (transaction.InternalId)
        response.data.InternalId = transaction.InternalId;
    response.data.Portfolio.InternalId = transaction.Portfolio.InternalId;
    
    if (transaction.DestinationPortfolio !== null)
        response.data.DestinationPortfolio.InternalId = transaction.DestinationPortfolio?.InternalId;
    
    response.data.Operation.InternalId = transaction.Operation.InternalId;
    
    if (transaction.ParentTransaction !== null)
        response.data.ParentTransaction.InternalId = transaction.ParentTransaction?.InternalId;

    for (const impact of response.data.Impacts ?? []) {
        const sourceImpacts = transaction.Impacts ?? [];
        const sourceImpactById = sourceImpacts.find(source =>
            source.Id !== 0 && source.Id === impact.Id
        );
        const responsePortfolioId = impact.Portfolio?.Id;
        const matchingSourceImpacts = sourceImpacts.filter(source =>
            (responsePortfolioId === undefined || responsePortfolioId === null ||
                source.Portfolio?.Id === responsePortfolioId) &&
            source.PortfolioAttribute?.Id === impact.PortfolioAttribute?.Id &&
            source.ImpactType === impact.ImpactType &&
            source.OperationType === impact.OperationType &&
            source.Value === impact.Value
        );
        const sourceImpact = sourceImpactById ??
            (matchingSourceImpacts.length === 1 ? matchingSourceImpacts[0] : undefined);

        if (sourceImpact) {
            impact.Portfolio = sourceImpact.Portfolio;
            impact.PortfolioAttribute = sourceImpact.PortfolioAttribute;
        }
    }
}

export const excludeTransaction = async (transaction: I.Transaction): Promise<I.Response> => {

    let response = await deleteTransaction(transaction.Id);
    if (response && !response.isLogged)
        return response;

   if (response.data){
        await deleteInternalTransaction(transaction.InternalId);
        await calculateBalanceByTransactionFromUpdate(transaction, null);
    }

    return response;
}

const transactionNotFoundResponse = (): I.Response => {
    let response = {} as I.Response;
    response.data = null;
    response.error = 'Transação não encontrada.';
    response.success = false;
    response.isLogged = true;
    return response;
}

export const excludeTransactionFromList = async (internalId: number): Promise<I.Response> => {
    let transaction = await loadTransactionByInternalId(internalId);
    if (!transaction)
        return transactionNotFoundResponse();

    return await excludeTransaction(transaction);
}

export const alterTransactionStatusFromList = async (
    internalId: number,
    consolidated: boolean
): Promise<I.Response> => {
    let sourceTransaction = await loadTransactionByInternalId(internalId);
    if (!sourceTransaction)
        return transactionNotFoundResponse();

    let transaction = {...sourceTransaction, Consolidated: consolidated};
    return await alterTransaction(sourceTransaction, transaction);
}

export const executeRecurringTransaction = async (mountDateInicio: Date): Promise<I.Response> => {
    let params = `BaseDate=${mountDateInicio.toISOString()}`;

    let response = await postRecurringTransactions(params);

    return response;
}

export const processActionTransaction = async (operation: string, id: number) => {
    let login = await getUserLoginEncrypt();

    if (operation === constants.acao.delete)
        await deleteInternalTransactionByExternalId(login, id);
}