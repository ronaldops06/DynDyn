import {constants} from "../constants";
import {TypesTransaction} from '../enums/enums';
import {
    DashboardItem,
    DashboardMonthlyTransaction,
    Operation,
    Portfolio,
    PortfolioAttribute,
    Transaction,
    TransactionImpact,
    TransactionTotals,
    TransactionView
} from "../interfaces/interfaces";
import {openDatabase} from "./database";
import SQLite from "react-native-sqlite-storage";
import {selectPortfolioByInternalId} from "./portfolio.repository";
import {formatSaoPauloDateTime} from "../dateTime";

export const createTableTransaction = async () => {
    const db = await openDatabase();

    await db.executeSql(`
        CREATE TABLE IF NOT EXISTS transactions
        (
            internal_id            INTEGER PRIMARY KEY AUTOINCREMENT,
            id                     NUMBER,
            value                  NUMBER,
            observation            TEXT,
            consolidated           NUMBER,
            installment            NUMBER,
            total_installments     NUMBER,
            portfolio_id             NUMBER,
            destination_portfolio_id NUMBER,
            operation_id           NUMBER,
            parent_transaction_id  NUMBER,
            data_criacao           TEXT,
            data_alteracao         TEXT,
            reference              TEXT
        );
    `);

    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transactions_id ON transactions (id);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transactions_reference ON transactions (reference);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transactions_portfolio_id ON transactions (portfolio_id);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transactions_operation_id ON transactions (operation_id);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transactions_data_criacao ON transactions (data_criacao);`);

    await db.executeSql(`
        CREATE TABLE IF NOT EXISTS transaction_impact
        (
            internal_id                   INTEGER PRIMARY KEY AUTOINCREMENT,
            id                            NUMBER,
            value                         NUMBER,
            transaction_id                NUMBER NOT NULL,
            portfolio_id                  NUMBER NOT NULL,
            portfolio_attribute_id        NUMBER,
            impact_type                   NUMBER,
            operation_type                NUMBER,
            applied_to_value              INTEGER NOT NULL DEFAULT 0,
            data_criacao                  TEXT,
            data_alteracao                TEXT,
            reference                     TEXT,
            FOREIGN KEY (transaction_id) REFERENCES transactions (internal_id) ON DELETE CASCADE,
            FOREIGN KEY (portfolio_id) REFERENCES portfolios (internal_id) ON DELETE CASCADE,
            FOREIGN KEY (portfolio_attribute_id) REFERENCES portfolio_attribute (internal_id) ON DELETE CASCADE
        );
    `);

    const [impactColumns] = await db.executeSql('PRAGMA table_info(transaction_impact)');
    let hasAppliedToValue = false;
    for (let index = 0; index < impactColumns.rows.length; index++) {
        if (impactColumns.rows.item(index).name === 'applied_to_value') {
            hasAppliedToValue = true;
            break;
        }
    }

    if (!hasAppliedToValue) {
        await db.executeSql(
            'ALTER TABLE transaction_impact ADD COLUMN applied_to_value INTEGER NOT NULL DEFAULT 0'
        );
    }

    const [columns] = await db.executeSql('PRAGMA table_info(transaction_impact)');
    let portfolioAttributeRequired = false;
    for (let index = 0; index < columns.rows.length; index++) {
        const column = columns.rows.item(index);
        if (column.name === 'portfolio_attribute_id') {
            portfolioAttributeRequired = column.notnull === 1;
            break;
        }
    }

    if (portfolioAttributeRequired) {
        await db.executeSql('DROP TABLE IF EXISTS transaction_impact_new');
        await db.executeSql(`
            CREATE TABLE transaction_impact_new
            (
                internal_id                   INTEGER PRIMARY KEY AUTOINCREMENT,
                id                            NUMBER,
                value                         NUMBER,
                transaction_id                NUMBER NOT NULL,
                portfolio_id                  NUMBER NOT NULL,
                portfolio_attribute_id        NUMBER,
                impact_type                   NUMBER,
                operation_type                NUMBER,
                applied_to_value              INTEGER NOT NULL DEFAULT 0,
                data_criacao                  TEXT,
                data_alteracao                TEXT,
                reference                     TEXT,
                FOREIGN KEY (transaction_id) REFERENCES transactions (internal_id) ON DELETE CASCADE,
                FOREIGN KEY (portfolio_id) REFERENCES portfolios (internal_id) ON DELETE CASCADE,
                FOREIGN KEY (portfolio_attribute_id) REFERENCES portfolio_attribute (internal_id) ON DELETE CASCADE
            );
        `);
        await db.executeSql(`
            INSERT INTO transaction_impact_new
                (internal_id, id, value, transaction_id, portfolio_id, portfolio_attribute_id,
                 impact_type, operation_type, applied_to_value, data_criacao, data_alteracao, reference)
            SELECT internal_id, id, value, transaction_id, portfolio_id, portfolio_attribute_id,
                   impact_type, operation_type, applied_to_value, data_criacao, data_alteracao, reference
            FROM transaction_impact;
        `);
        await db.executeSql('DROP TABLE transaction_impact');
        await db.executeSql('ALTER TABLE transaction_impact_new RENAME TO transaction_impact');
    }

    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transaction_impact_id ON transaction_impact (id);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transaction_impact_reference ON transaction_impact (reference);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transaction_impact_transaction_id ON transaction_impact (transaction_id);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transaction_impact_portfolio_id ON transaction_impact (portfolio_id);`);
    await db.executeSql(`CREATE INDEX IF NOT EXISTS idx_transaction_impact_portfolio_attribute_id ON transaction_impact (portfolio_attribute_id);`);
};

export const insertTransaction = async (userLogin: string, transaction: Transaction): Promise<Transaction> => {
    const db = await openDatabase();
    const {
        Id,
        Value,
        Observation,
        Consolidated,
        Installment,
        TotalInstallments,
        Portfolio,
        DestinationPortfolio,
        Operation,
        ParentTransaction,
        DataCriacao,
        DataAlteracao
    } = transaction;

    const result = await db.executeSql(
        'INSERT INTO transactions '
        + '( id'
        + ', value'
        + ', observation'
        + ', consolidated'
        + ', installment'
        + ', total_installments'
        + ', portfolio_id'
        + ', destination_portfolio_id'
        + ', operation_id'
        + ', parent_transaction_id'
        + ', data_criacao'
        + ', data_alteracao'
        + ', reference'
        + ') VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [Id,
            Value,
            Observation,
            Consolidated ? 1 : 0,
            Installment,
            TotalInstallments,
            Portfolio?.InternalId,
            DestinationPortfolio?.InternalId,
            Operation?.InternalId,
            ParentTransaction?.InternalId,
            formatSaoPauloDateTime(DataCriacao),
            formatSaoPauloDateTime(DataAlteracao),
            userLogin]
    );

    transaction.InternalId = result[0].insertId;

    for (const impact of transaction.Impacts ?? []) {
        await insertTransactionImpact(userLogin, transaction.InternalId, impact, db);
    }

    return transaction;
};

export const updateTransaction = async (transaction: Transaction): Promise<Transaction> => {
    const db = await openDatabase();
    const {
        Id,
        Value,
        Observation,
        Consolidated,
        Installment,
        TotalInstallments,
        Portfolio,
        DestinationPortfolio,
        Operation,
        ParentTransaction,
        DataCriacao,
        DataAlteracao,
        InternalId
    } = transaction;

    await db.executeSql(
        'UPDATE transactions '
        + 'SET id = ?'
        + ', value = ?'
        + ', observation = ?'
        + ', consolidated = ?'
        + ', installment = ?'
        + ', total_installments = ?'
        + ', portfolio_id = ?'
        + ', destination_portfolio_id = ?'
        + ', operation_id = ?'
        + ', parent_transaction_id = ?'
        + ', data_criacao = ?'
        + ', data_alteracao = ?'
        + 'WHERE internal_id = ?',
        [Id,
            Value,
            Observation,
            Consolidated ? 1 : 0,
            Installment,
            TotalInstallments,
            Portfolio?.InternalId,
            DestinationPortfolio?.InternalId,
            Operation?.InternalId,
            ParentTransaction?.InternalId,
            formatSaoPauloDateTime(DataCriacao),
            formatSaoPauloDateTime(DataAlteracao),
            InternalId
        ]
    );

    if (transaction.Impacts !== undefined) {
        const referenceResult = await db.executeSql(
            'SELECT reference ' +
            '  FROM transactions ' +
            ' WHERE internal_id = ?',
            [InternalId]
        );
        const userLogin = referenceResult[0]?.rows.length > 0
            ? referenceResult[0].rows.item(0).reference
            : undefined;

        if (userLogin === undefined) {
            throw new Error(`Transaction ${InternalId} was not found while updating impacts.`);
        }

        const currentImpacts = await db.executeSql(
            'SELECT internal_id, id ' +
            '  FROM transaction_impact ' +
            ' WHERE reference = ? ' +
            '   AND transaction_id = ?',
            [userLogin, InternalId]
        );
        const currentRows = currentImpacts[0]?.rows;
        const retainedIds = new Set<number>();

        for (const impact of transaction.Impacts) {
            let currentInternalId: number | undefined;
            for (let i = 0; i < (currentRows?.length ?? 0); i++) {
                const current = currentRows.item(i);
                if (current.id === impact.Id || (impact.InternalId > 0 && current.internal_id === impact.InternalId)) {
                    currentInternalId = current.internal_id;
                    break;
                }
            }

            if (currentInternalId === undefined) {
                await insertTransactionImpact(userLogin, InternalId, impact, db);
            } else {
                retainedIds.add(currentInternalId);
                impact.InternalId = currentInternalId;
                await updateTransactionImpact(userLogin, InternalId, impact, db);
            }
        }

        for (let i = 0; i < (currentRows?.length ?? 0); i++) {
            const current = currentRows.item(i);
            if (!retainedIds.has(current.internal_id)
                && !transaction.Impacts.some(impact => impact.Id === current.id)) {
                await deleteTransactionImpact(userLogin, InternalId, current.internal_id, db);
            }
        }
    }

    return transaction;
};

export const deleteInternalTransactionByExternalId = async (userLogin: string, id: number) => {
    const db = await openDatabase();
    await db.executeSql(
        'DELETE FROM transaction_impact' +
        ' WHERE reference = ?' +
        '   AND transaction_id IN (SELECT internal_id FROM transactions WHERE reference = ? AND id = ?)',
        [userLogin, userLogin, id]);
    await db.executeSql(
        'DELETE FROM transactions' +
        ' WHERE reference = ?' +
        '   AND id = ?'
        , [userLogin,
            id]);
};

export const deleteInternalTransaction = async (internalId: number) => {
    const db = await openDatabase();
    await db.executeSql(
        'DELETE ' +
        '  FROM transaction_impact ' +
        ' WHERE transaction_id = ?',
        [internalId]);
    await db.executeSql(
        'DELETE'
        + '  FROM transactions'
        + ' WHERE internal_id = ?', [internalId]);
};

export const deleteAllTransactions = async (userLogin: string) => {
    const db = await openDatabase();
    await db.executeSql(
        'DELETE ' +
        '  FROM transaction_impact ' +
        ' WHERE reference = ?',
        [userLogin]);
    await db.executeSql(
        'DELETE' +
        '  FROM transactions' +
        ' WHERE reference = ?', [userLogin]);
}

export const selectAllTransactions = async (userLogin: string, dateInicio: Date, dateFim: Date, pageNumber: number): Promise<Transaction[]> => {
    const db = await openDatabase();

    const results = await db.executeSql(
        queryBase()
        + '   AND trn.data_criacao BETWEEN ? AND ?'
        + ' ORDER BY trn.data_criacao DESC'
        + '  LIMIT ? '
        + '  OFFSET ?',
        [userLogin,
            formatSaoPauloDateTime(dateInicio),
            formatSaoPauloDateTime(dateFim),
            constants.pageSize,
            (pageNumber - 1) * constants.pageSize
        ]);

    const transactions: Transaction[] = [];
    results.forEach(result => {
        for (let i = 0; i < result.rows.length; i++) {
            transactions.push(formatResult(result.rows.item(i)));
        }
    });

    for (const transaction of transactions) {
        await populateTransactionImpacts(transaction, userLogin);
    }

    return transactions;
};

export const selectAllTransactionsView = async (
    userLogin: string,
    dateInicio: Date,
    dateFim: Date,
    pageNumber: number
): Promise<TransactionView[]> => {
    const db = await openDatabase();

    const results = await db.executeSql(
        queryBaseView()
        + '   AND trn.data_criacao BETWEEN ? AND ?'
        + ' ORDER BY trn.data_criacao DESC'
        + '  LIMIT ?'
        + '  OFFSET ?',
        [
            userLogin,
            formatSaoPauloDateTime(dateInicio),
            formatSaoPauloDateTime(dateFim),
            constants.pageSize,
            (pageNumber - 1) * constants.pageSize
        ]);

    const transactions: TransactionView[] = [];
    results.forEach(result => {
        for (let i = 0; i < result.rows.length; i++) {
            transactions.push(formatResultView(result.rows.item(i)));
        }
    });

    return transactions;
};

export const selectTransactionsByOperationInternalId = async (
    userLogin: string,
    operationInternalId: number,
    onlyLast: boolean = false
): Promise<Transaction[]> => {
    const db = await openDatabase();
    const results = await db.executeSql(
        queryBase()
        + '   AND ope.internal_id = ?'
        + ' ORDER BY trn.data_criacao DESC'
        + (onlyLast ? ' LIMIT 1' : ''),
        [userLogin, operationInternalId]);

    const transactions: Transaction[] = [];
    results.forEach(result => {
        for (let i = 0; i < result.rows.length; i++) {
            transactions.push(formatResult(result.rows.item(i)));
        }
    });

    for (const transaction of transactions) {
        await populateTransactionImpacts(transaction, userLogin);
    }

    return transactions;
};

export const selectContAll = async (userLogin: string, dateInicio: Date, dateFim: Date): Promise<number> => {
    const db = await openDatabase();

    const results = await db.executeSql(
        'SELECT COUNT(*) AS total_records'
        + '  FROM transactions '
        + ' WHERE reference = ?'
        + '   AND data_criacao BETWEEN ? AND ?',
        [userLogin,
            formatSaoPauloDateTime(dateInicio),
            formatSaoPauloDateTime(dateFim),
        ]);

    return results[0]?.rows.length > 0
        ? results[0].rows.item(0).total_records
        : 0;
};

export const selectTransactionsTotals = async (userLogin: string, dateInicio: Date, dateFim: Date, consolidated: boolean | null = null): Promise<TransactionTotals> => {
    const db = await openDatabase();

    let params = [];
    
    let query = 'SELECT ope.salary AS salary'
        + '     , ope.type AS type'
        + '     , SUM(trn.value) AS value'
        + '  FROM transactions trn'
        + '       INNER JOIN operations ope ON ope.internal_id = trn.operation_id'
        + ' WHERE trn.reference = ?'
        + '   AND ope.type     != ?'
        + '   AND ope.salary    = ?'
        + '   AND trn.data_criacao BETWEEN ? AND ?';
    
    if (consolidated !== null)
        query += '   AND trn.consolidated = ?';
            
    query += ' GROUP BY ope.salary, ope.type';
    
    params.push(userLogin);
    params.push(constants.operationType.transfer.Id);
    params.push(0);
    params.push(formatSaoPauloDateTime(dateInicio));
    params.push(formatSaoPauloDateTime(dateFim));
    
    if (consolidated !== null)
        params.push(consolidated ? 1 : 0);
    
    params.push(userLogin);
    params.push(constants.operationType.transfer.Id);
    params.push(1);
    params.push(formatSaoPauloDateTime(dateInicio));
    params.push(formatSaoPauloDateTime(dateFim));

    if (consolidated !== null)
        params.push(consolidated ? 1 : 0);
    
    const results = await db.executeSql(
        query +
        ' UNION ALL ' +
        query, 
        params);

    return formatResultTotals(results[0]?.rows)
}

export const selectTransactionById = async (userLogin: string, id: number): Promise<Transaction | undefined> => {
    const db = await openDatabase();
    const result = await db.executeSql(queryBase() + '   AND trn.id = ?', [userLogin, id]);

    if (result[0]?.rows.length === 0) {
        return undefined;
    }

    const transaction = formatResult(result[0].rows.item(0));
    return transaction;
}

export const selectTransactionInternalIdByExternalId = async (
    userLogin: string,
    id: number
): Promise<number | undefined> => {
    const db = await openDatabase();
    const result = await db.executeSql(
        'SELECT trn.internal_id'
        + '  FROM transactions trn'
        + ' WHERE trn.reference = ?'
        + '   AND trn.id = ?'
        + ' LIMIT 1',
        [userLogin, id]);

    return result[0]?.rows.length > 0
        ? result[0].rows.item(0).internal_id
        : undefined;
};

export const selectTransactionByInternalId = async (userLogin: string, internalId: number): Promise<Transaction | undefined> => {
    const db = await openDatabase();
    const result = await db.executeSql(queryBase() + '   AND trn.internal_id = ?', [userLogin, internalId]);

    if (result[0]?.rows.length === 0) {
        return undefined;
    }

    const transaction = formatResult(result[0].rows.item(0));
    await populateTransactionImpacts(transaction, userLogin);
    return transaction;
}

export const selectTransactionImpactsByTransactionInternalId = async (
    userLogin: string,
    transactionInternalId: number
): Promise<TransactionImpact[]> => {
    const db = await openDatabase();
    const results = await db.executeSql(
        'SELECT * FROM transaction_impact' +
        ' WHERE reference = ?' +
        '   AND transaction_id = ?' +
        ' ORDER BY internal_id',
        [userLogin, transactionInternalId]
    );

    const impacts: TransactionImpact[] = [];
    const portfolios = new Map<number, Portfolio>();

    for (const result of results) {
        for (let i = 0; i < result.rows.length; i++) {
            const item = result.rows.item(i);
            let portfolio = portfolios.get(item.portfolio_id);
            if (!portfolio) {
                portfolio = await selectPortfolioByInternalId(userLogin, item.portfolio_id);
                if (!portfolio) {
                    throw new Error(`Portfolio ${item.portfolio_id} referenced by transaction impact was not found.`);
                }
                portfolios.set(item.portfolio_id, portfolio);
            }

            const portfolioAttribute = item.portfolio_attribute_id == null
                ? null
                : portfolio.Attributes?.find(attribute => attribute.InternalId === item.portfolio_attribute_id) ?? null;
            if (item.portfolio_attribute_id != null && !portfolioAttribute) {
                throw new Error(`Portfolio attribute ${item.portfolio_attribute_id} referenced by transaction impact was not found.`);
            }

            impacts.push(formatResultTransactionImpact(item, portfolio, portfolioAttribute));
        }
    }

    return impacts;
}

const insertTransactionImpact = async (
    userLogin: string,
    transactionInternalId: number,
    impact: TransactionImpact,
    db: SQLite.SQLiteDatabase
) => {
    const portfolioInternalId = await resolveImpactPortfolioInternalId(userLogin, impact, db);
    const result = await db.executeSql(
        'INSERT INTO transaction_impact' +
        ' (id, value, transaction_id, portfolio_id, portfolio_attribute_id, impact_type, operation_type, applied_to_value, data_criacao, data_alteracao, reference)' +
        ' VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
            impact.Id,
            impact.Value,
            transactionInternalId,
            portfolioInternalId,
            impact.PortfolioAttribute?.InternalId ?? null,
            impact.ImpactType,
            impact.OperationType,
            impact.AppliedToValue === 1 ? 1 : 0,
            formatSaoPauloDateTime(impact.DataCriacao),
            formatSaoPauloDateTime(impact.DataAlteracao),
            userLogin
        ]
    );

    impact.InternalId = result[0].insertId;
};

const updateTransactionImpact = async (
    userLogin: string,
    transactionInternalId: number,
    impact: TransactionImpact,
    db: SQLite.SQLiteDatabase
) => {
    const portfolioInternalId = await resolveImpactPortfolioInternalId(userLogin, impact, db);
    await db.executeSql(
        'UPDATE transaction_impact' +
        ' SET id = ?' +
        '   , value = ?' +
        '   , portfolio_id = ?' +
        '   , portfolio_attribute_id = ?' +
        '   , impact_type = ?' +
        '   , operation_type = ?' +
        '   , applied_to_value = ?' +
        '   , data_criacao = ?' +
        '   , data_alteracao = ?' +
        ' WHERE reference = ?' +
        '   AND transaction_id = ?' +
        '   AND internal_id = ?',
        [
            impact.Id,
            impact.Value,
            portfolioInternalId,
            impact.PortfolioAttribute?.InternalId ?? null,
            impact.ImpactType,
            impact.OperationType,
            impact.AppliedToValue === 1 ? 1 : 0,
            formatSaoPauloDateTime(impact.DataCriacao),
            formatSaoPauloDateTime(impact.DataAlteracao),
            userLogin,
            transactionInternalId,
            impact.InternalId
        ]
    );
};

const resolveImpactPortfolioInternalId = async (
    userLogin: string,
    impact: TransactionImpact,
    db: SQLite.SQLiteDatabase
): Promise<number> => {
    if (!impact.Portfolio || !impact.Portfolio.Id) {
        throw new Error(`Transaction impact ${impact.Id} does not include a valid portfolio.`);
    }

    if (impact.Portfolio.InternalId) {
        return impact.Portfolio.InternalId;
    }

    const result = await db.executeSql(
        'SELECT internal_id FROM portfolios WHERE reference = ? AND id = ?',
        [userLogin, impact.Portfolio.Id]
    );
    if (!result[0]?.rows.length) {
        throw new Error(`Portfolio ${impact.Portfolio.Id} for transaction impact ${impact.Id} was not found locally.`);
    }

    const portfolioInternalId = result[0].rows.item(0).internal_id;
    impact.Portfolio.InternalId = portfolioInternalId;
    return portfolioInternalId;
};

const deleteTransactionImpact = async (
    userLogin: string,
    transactionInternalId: number,
    impactInternalId: number,
    db: SQLite.SQLiteDatabase
) => {
    await db.executeSql(
        'DELETE FROM transaction_impact' +
        ' WHERE reference = ?' +
        '   AND transaction_id = ?' +
        '   AND internal_id = ?',
        [userLogin, transactionInternalId, impactInternalId]
    );
};

const populateTransactionImpacts = async (transaction: Transaction, userLogin: string) => {
    transaction.Impacts = await selectTransactionImpactsByTransactionInternalId(userLogin, transaction.InternalId);

    if (transaction.ParentTransaction) {
        transaction.ParentTransaction.Impacts = await selectTransactionImpactsByTransactionInternalId(
            userLogin,
            transaction.ParentTransaction.InternalId
        );
    }
};

const formatResultTransactionImpact = (
    item: any,
    portfolio: Portfolio,
    portfolioAttribute: PortfolioAttribute | null
): TransactionImpact => ({
    InternalId: item.internal_id,
    Id: item.id,
    Value: item.value,
    Portfolio: portfolio,
    PortfolioAttribute: portfolioAttribute,
    ImpactType: item.impact_type,
    OperationType: item.operation_type,
    AppliedToValue: Number(item.applied_to_value),
    DataCriacao: item.data_criacao,
    DataAlteracao: item.data_alteracao
});

export const selectDashboardTransactionGroupByMonthAndCategory = async (userLogin: string, dateInicio: Date, dateFim: Date, operationType: number): Promise<DashboardItem[]> => {
    const db = await openDatabase();
    
    const results = await db.executeSql(
        'SELECT cat.name label' +
        '     , ROUND(SUM(trn.value), 2) value' +
        '  FROM transactions trn' +
        '     , operations   ope' +
        '     , categories   cat' +
        ' WHERE trn.operation_id = ope.internal_id' +
        '   AND ope.category_id  = cat.internal_id' +
        '   AND ope.salary       = 0' +
        '   AND trn.reference    = ?' +
        '   AND trn.data_criacao BETWEEN ? AND ?' +
        '   AND ope.type         = ?'+
        ' GROUP BY cat.name',
        [userLogin,
            formatSaoPauloDateTime(dateInicio),
            formatSaoPauloDateTime(dateFim),
            operationType
        ]
    );

    const dashboardItens: DashboardItem[] = [];
        
    results.forEach(result => {
        for (let i = 0; i < result.rows.length; i++) {
            dashboardItens.push(formatResultDashboard(result.rows.item(i)));
        }
    });
    
    return dashboardItens;
}

export const selectDashboardTransactionsByMonth = async (
    userLogin: string,
    dateInicio: Date,
    dateFim: Date
): Promise<DashboardMonthlyTransaction[]> => {
    const db = await openDatabase();
    const revenueType = constants.operationType.revenue.Id;
    const expenseType = constants.operationType.expense.Id;

    const results = await db.executeSql(
        'SELECT strftime(\'%Y-%m\', trn.data_criacao) AS label' +
        '     , ROUND(SUM(CASE WHEN ope.type = ? THEN trn.value ELSE 0 END), 2) AS revenue' +
        '     , ROUND(SUM(CASE WHEN ope.type = ? THEN trn.value ELSE 0 END), 2) AS expense' +
        '  FROM transactions trn' +
        ' INNER JOIN operations ope ON ope.internal_id = trn.operation_id' +
        ' WHERE trn.reference = ?' +
        '   AND trn.data_criacao BETWEEN ? AND ?' +
        '   AND ope.salary = 0' +
        '   AND ope.type IN (?, ?)' +
        ' GROUP BY strftime(\'%Y-%m\', trn.data_criacao)' +
        ' ORDER BY label',
        [
            revenueType,
            expenseType,
            userLogin,
            formatSaoPauloDateTime(dateInicio),
            formatSaoPauloDateTime(dateFim),
            revenueType,
            expenseType
        ]
    );

    const dashboardItems: DashboardMonthlyTransaction[] = [];
    for (const result of results) {
        for (let i = 0; i < result.rows.length; i++) {
            const row = result.rows.item(i);
            dashboardItems.push({
                Label: row.label,
                Revenue: Number(row.revenue),
                Expense: Number(row.expense)
            });
        }
    }

    return dashboardItems;
}

export const existsTransactionRelationshipOperation = async (userLogin: string, operationInternalId: number): Promise<boolean> => {
    const db = await openDatabase();

    const result = await db.executeSql(
        'SELECT *' +
        ' FROM transactions' +
        ' WHERE reference = ?' +
        '   AND operation_id = ?' +
        ' LIMIT 1'
        , [userLogin, operationInternalId]);

    return result[0]?.rows.length > 0;
}

export const existsTransactionRelationshipPortfolio = async (userLogin: string, portfolioInternalId: number): Promise<boolean> => {
    const db = await openDatabase();

    const result = await db.executeSql(
        'SELECT *' +
        ' FROM transactions' +
        ' WHERE reference = ?' +
        '   AND (portfolio_id = ?' +
        '    OR destination_portfolio_id = ?)' +
        ' LIMIT 1'
        , [ userLogin,
            portfolioInternalId, 
            portfolioInternalId ]);
    
    return result[0]?.rows.length > 0;
}

const queryBase = () => {
    return 'SELECT trn.*'
        + '     , ope.internal_id AS operation_internal_id'
        + '     , ope.id AS operation_id'
        + '     , ope.name AS operation_name'
        + '     , ope.type AS operation_type'
        + '     , ope.recurrent AS operation_recurrent'
        + '     , ope.salary AS operation_salary'
        + '     , ope.status AS operation_status'
        + '     , ope.data_criacao AS operation_data_criacao'
        + '     , ope.data_alteracao AS operation_data_alteracao'
        + '     , ope_cat.internal_id AS ope_cat_internal_id'
        + '     , ope_cat.id AS ope_cat_id'
        + '     , ope_cat.name AS ope_cat_name'
        + '     , ope_cat.type AS ope_cat_type'
        + '     , ope_cat.status AS ope_cat_status'
        + '     , ope_cat.data_criacao AS ope_cat_data_criacao'
        + '     , ope_cat.data_alteracao AS ope_cat_data_alteracao'
        + '     , (SELECT group_concat(ope_rol.name, \';\')'
        + '          FROM operation_roles       ope_rol,'
        + '               operations_roles_link link'
        + '         WHERE ope_rol.internal_id = link.operation_role_id'
        + '           AND link.operation_id   = ope.internal_id) AS ope_roles'
        + '     , act.internal_id AS portfolio_internal_id'
        + '     , act.id AS portfolio_id'
        + '     , act.name AS portfolio_name'
        + '     , act.type AS portfolio_type'
        + '     , act.group_portfolio AS portfolio_group'
        + '     , act.status AS portfolio_status'
        + '     , act.data_criacao AS portfolio_data_criacao'
        + '     , act.data_alteracao AS portfolio_data_alteracao'
        + '     , act_cat.internal_id AS act_cat_internal_id'
        + '     , act_cat.id AS act_cat_id'
        + '     , act_cat.name AS act_cat_name'
        + '     , act_cat.type AS act_cat_type'
        + '     , act_cat.status AS act_cat_status'
        + '     , act_cat.data_criacao AS act_cat_data_criacao'
        + '     , act_cat.data_alteracao AS act_cat_data_alteracao'
        + '     , dest_act.internal_id AS dest_act_internal_id'
        + '     , dest_act.id AS dest_act_id'
        + '     , dest_act.name AS dest_act_name'
        + '     , dest_act.type AS dest_act_type'
        + '     , dest_act.group_portfolio AS dest_act_group'
        + '     , dest_act.status AS dest_act_status'
        + '     , dest_act.data_criacao AS dest_act_data_criacao'
        + '     , dest_act.data_alteracao AS dest_act_data_alteracao'
        + '     , dest_act_cat.internal_id AS dest_act_cat_internal_id'
        + '     , dest_act_cat.id AS dest_act_cat_id'
        + '     , dest_act_cat.name AS dest_act_cat_name'
        + '     , dest_act_cat.type AS dest_act_cat_type'
        + '     , dest_act_cat.status AS dest_act_cat_status'
        + '     , dest_act_cat.data_criacao AS dest_act_cat_data_criacao'
        + '     , dest_act_cat.data_alteracao AS dest_act_cat_data_alteracao'
        + '     , par_trn.internal_id AS par_trn_internal_id'
        + '     , par_trn.id AS par_trn_id'
        + '     , par_trn.value AS par_trn_value'
        + '     , par_trn.observation AS par_trn_observation'
        + '     , par_trn.consolidated AS par_trn_consolidated'
        + '     , par_trn.installment AS par_trn_installment'
        + '     , par_trn.total_installments AS par_trn_total_installments'
        + '     , par_trn.data_criacao AS par_trn_data_criacao'
        + '     , par_trn.data_alteracao AS par_trn_data_alteracao'
        + '  FROM transactions trn'
        + '       INNER JOIN operations ope ON trn.operation_id = ope.internal_id'
        + '       INNER JOIN categories ope_cat ON ope.category_id = ope_cat.internal_id' 
        + '       INNER JOIN portfolios act ON trn.portfolio_id = act.internal_id'
        + '       INNER JOIN categories act_cat ON act.category_id = act_cat.internal_id'
        + '       LEFT JOIN portfolios dest_act ON dest_act.internal_id = trn.destination_portfolio_id'
        + '       LEFT JOIN categories dest_act_cat ON dest_act_cat.internal_id = dest_act.category_id'
        + '       LEFT JOIN transactions par_trn ON par_trn.internal_id = trn.parent_transaction_id'
        + ' WHERE trn.reference = ?';
}

const queryBaseView = () => {
    return 'SELECT trn.internal_id'
        + '     , trn.id'
        + '     , trn.value'
        + '     , trn.observation'
        + '     , trn.consolidated'
        + '     , trn.destination_portfolio_id AS destination_portfolio_internal_id'
        + '     , trn.data_criacao'
        + '     , trn.installment'
        + '     , trn.total_installments'
        + '     , ope.id AS operation_id'
        + '     , ope.name AS operation_name'
        + '     , ope.type AS operation_type'
        + '     , (SELECT group_concat(ope_rol.name, \';\')'
        + '          FROM operation_roles ope_rol,'
        + '               operations_roles_link link'
        + '         WHERE ope_rol.internal_id = link.operation_role_id'
        + '           AND link.operation_id = ope.internal_id) AS operation_roles'
        + '     , ope_cat.id AS operation_category_id'
        + '     , act.id AS portfolio_id'
        + '     , act.name AS portfolio_name'
        + '     , dest_act.id AS destination_portfolio_id'
        + '     , dest_act.name AS dest_act_name'
        + '  FROM transactions trn'
        + '       INNER JOIN operations ope ON trn.operation_id = ope.internal_id'
        + '       INNER JOIN categories ope_cat ON ope.category_id = ope_cat.internal_id'
        + '       INNER JOIN portfolios act ON trn.portfolio_id = act.internal_id'
        + '       LEFT JOIN portfolios dest_act ON dest_act.internal_id = trn.destination_portfolio_id'
        + ' WHERE trn.reference = ?';
}

const formatResult = (item: any): Transaction => {
    const transaction: Transaction = {
        InternalId: item.internal_id,
        Id: item.id,
        Value: item.value,
        Observation: item.observation,
        Consolidated: (item.consolidated === 1),
        Installment: item.installment,
        TotalInstallments: item.total_installments,
        DataCriacao: item.data_criacao,
        DataAlteracao: item.data_alteracao,
        IsSelectedItem: false,
        Portfolio: {
            InternalId: item.portfolio_internal_id,
            Id: item.portfolio_id,
            Name: item.portfolio_name,
            Type: item.portfolio_type,
            Group: item.portfolio_group,
            Status: item.portfolio_status,
            ParentPortfolio: null,
            Category: {
                InternalId: item.act_cat_internal_id,
                Id: item.act_cat_id,
                Name: item.act_cat_name,
                Type: item.act_cat_type,
                Status: item.act_cat_status,
                DataCriacao: item.act_cat_data_criacao,
                DataAlteracao: item.act_cat_data_alteracao
            },
            DataCriacao: item.portfolio_data_criacao,
            DataAlteracao: item.portfolio_data_alteracao
        },
        DestinationPortfolio: null,
        ParentTransaction: null,
        Impacts: [] as TransactionImpact[],
        Operation: {
            InternalId: item.operation_internal_id,
            Id: item.operation_id,
            Name: item.operation_name,
            Type: item.operation_type,
            Recurrent: (item.operation_recurrent === 1),
            Salary: (item.operation_salary === 1),
            Status: item.operation_status,
            Category: {
                InternalId: item.ope_cat_internal_id,
                Id: item.ope_cat_id,
                Name: item.ope_cat_name,
                Type: item.ope_cat_type,
                Status: item.ope_cat_status,
                DataCriacao: item.ope_cat_data_criacao,
                DataAlteracao: item.ope_cat_data_alteracao
            },
            DataCriacao: item.operation_data_criacao,
            DataAlteracao: item.operation_data_alteracao,
            Roles: item.ope_roles
        }
    };

    if (item.dest_act_internal_id) {
        transaction.DestinationPortfolio = {
            InternalId: item.dest_act_internal_id,
            Id: item.dest_act_id,
            Name: item.dest_act_name,
            Type: item.dest_act_type,
            Group: item.dest_act_group,
            Status: item.dest_act_status,
            ParentPortfolio: null,
            Category: {
                InternalId: item.dest_act_cat_internal_id,
                Id: item.dest_act_cat_id,
                Name: item.dest_act_cat_name,
                Type: item.dest_act_cat_type,
                Status: item.dest_act_cat_status,
                DataCriacao: item.dest_act_cat_data_criacao,
                DataAlteracao: item.dest_act_cat_data_alteracao
            },
            DataCriacao: item.dest_act_data_criacao,
            DataAlteracao: item.dest_act_data_alteracao
        };
    }

    if (item.par_trn_internal_id) {
        transaction.ParentTransaction = {
            InternalId: item.par_trn_internal_id,
            Id: item.par_trn_id,
            Value: item.par_trn_value,
            Observation: item.par_trn_observation,
            Consolidated: item.par_trn_consolidated === 1 ? true : false,
            Installment: item.par_trn_installment,
            TotalInstallments: item.par_trn_total_installments,
            Portfolio: {} as Portfolio,
            DestinationPortfolio: null,
            ParentTransaction: null,
            Impacts: [] as TransactionImpact[],
            Operation: {} as Operation,
            DataCriacao: item.par_trn_data_criacao,
            DataAlteracao: item.par_trn_data_alteracao,
        }
    }

    return transaction;
}

const formatResultView = (item: any): TransactionView => {
    const transaction: TransactionView = {
        InternalId: item.internal_id,
        Id: item.id,
        Value: item.value,
        Observation: item.observation ?? "",
        Consolidated: (item.consolidated === 1),
        Installment: item.installment,
        TotalInstallments: item.total_installments,
        DataCriacao: item.data_criacao,
        IsSelectedItem: false,
        Operation: {
            Id: item.operation_id,
            Name: item.operation_name,
            Type: item.operation_type,
            Roles: item.operation_roles,
            Category: {
                Id: item.operation_category_id
            }
        },
        Portfolio: {
            Id: item.portfolio_id,
            Name: item.portfolio_name
        },
        DestinationPortfolio: item.destination_portfolio_internal_id !== null
            ? {
                Id: item.destination_portfolio_id,
                Name: item.dest_act_name
            }
            : null
    };

    return transaction;
};

const formatResultTotals = (rows: any): TransactionTotals => {
    let transactionTotals: TransactionTotals = {
        Transfer: 0,
        Credit: 0,
        Debit: 0,
        CreditSalary: 0,
        DebitSalary: 0
    };

    for (let i = 0; i < rows.length; i++) {
        if (rows.item(i).type === TypesTransaction.Transference) {
            transactionTotals.Transfer = rows.item(i).value;
        } else if (rows.item(i).type === TypesTransaction.Expense) {
            if (rows.item(i).salary === 1)
                transactionTotals.DebitSalary = rows.item(i).value;
            else
                transactionTotals.Debit = rows.item(i).value;
        } else if (rows.item(i).type === TypesTransaction.Revenue) {
            if (rows.item(i).salary === 1)
                transactionTotals.CreditSalary = rows.item(i).value;
            else
                transactionTotals.Credit = rows.item(i).value;
        }
    }

    return transactionTotals;
}

const formatResultDashboard = (row: any): DashboardItem => {
    const dashboardItem: DashboardItem = {
        Label: row.label,
        Value: row.value,
    }

    return dashboardItem;
}