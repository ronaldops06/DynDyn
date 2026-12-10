import {describe, expect, it} from '@jest/globals';
import {constants} from '../../constants';
import {Portfolio, TransactionImpact} from '../../interfaces/interfaces';
import {ensureTransactionImpacts, findTransactionImpactIndex} from './transaction-utils';

const portfolio = (id: number): Portfolio => ({
    InternalId: id,
    Id: id,
    Name: `Portfolio ${id}`
} as Portfolio);

describe('ensureTransactionImpacts', () => {
    it('creates a balance-applying deduction for an empty impact list', () => {
        const source = portfolio(10);

        const impacts = ensureTransactionImpacts(
            [],
            125.5,
            constants.operationType.expense.Id,
            source,
            null
        );

        expect(impacts).toHaveLength(1);
        expect(impacts[0]).toMatchObject({
            Value: 125.5,
            Portfolio: source,
            ImpactType: constants.transactionImpactType.deduction.Id,
            OperationType: constants.transactionImpactOperationType.subtraction.Id,
            AppliedToValue: 1,
            IsOrigin: 1
        });
    });

    describe('findTransactionImpactIndex', () => {
        it('matches an edited impact by its stable id after its attribute target is removed', () => {
            const original = {
                InternalId: 7,
                Id: 25,
                Portfolio: portfolio(10),
                IsOrigin: 0,
                PortfolioAttribute: {
                    InternalId: 3,
                    Id: 12,
                    Attribute: {InternalId: 6}
                }
            } as TransactionImpact;
            const updated = {
                ...original,
                AppliedToValue: 1,
                PortfolioAttribute: null
            };

            expect(findTransactionImpactIndex([original], updated, original)).toBe(0);
        });

        it('matches an unsynchronized edited impact by its original object', () => {
            const original = {
                InternalId: 0,
                Id: 0,
                Portfolio: portfolio(10),
                IsOrigin: 0,
                PortfolioAttribute: {
                    InternalId: 3,
                    Id: 12,
                    Attribute: {InternalId: 6}
                }
            } as TransactionImpact;
            const updated = {
                ...original,
                AppliedToValue: 1,
                PortfolioAttribute: null
            };

            expect(findTransactionImpactIndex([original], updated, original)).toBe(0);
        });
    });

    it('normalizes existing deductions to apply to the balance', () => {
        const source = portfolio(10);
        const existingImpact = {
            InternalId: 5,
            Id: 25,
            Value: 50,
            Portfolio: source,
            PortfolioAttribute: null,
            ImpactType: constants.transactionImpactType.deduction.Id,
            OperationType: constants.transactionImpactOperationType.subtraction.Id,
            AppliedToValue: 0,
            IsOrigin: 1
        };

        const impacts = ensureTransactionImpacts(
            [existingImpact],
            50,
            constants.operationType.expense.Id,
            source,
            null
        );

        expect(impacts).toHaveLength(1);
        expect(impacts[0].AppliedToValue).toBe(1);
        expect(impacts[0].OperationType).toBe(constants.transactionImpactOperationType.subtraction.Id);
        expect(existingImpact.AppliedToValue).toBe(0);
    });

    it('moves an existing transaction deduction when its selected portfolio changes', () => {
        const previousSource = portfolio(10);
        const source = portfolio(20);
        const existingImpact = {
            InternalId: 7,
            Id: 25,
            Value: 50,
            Portfolio: previousSource,
            PortfolioAttribute: null,
            ImpactType: constants.transactionImpactType.deduction.Id,
            OperationType: constants.transactionImpactOperationType.subtraction.Id,
            AppliedToValue: 1,
            IsOrigin: 0
        } as TransactionImpact;

        const impacts = ensureTransactionImpacts(
            [existingImpact],
            50,
            constants.operationType.expense.Id,
            source,
            null,
            previousSource
        );

        expect(impacts).toHaveLength(1);
        expect(impacts[0]).toMatchObject({
            InternalId: existingImpact.InternalId,
            Id: existingImpact.Id,
            Value: 50,
            Portfolio: source,
            ImpactType: constants.transactionImpactType.deduction.Id,
            OperationType: constants.transactionImpactOperationType.subtraction.Id,
            AppliedToValue: 1,
            IsOrigin: 1
        });
    });

    it('creates debit and credit impacts as deductions for a transfer', () => {
        const source = portfolio(10);
        const destination = portfolio(20);

        const impacts = ensureTransactionImpacts(
            [],
            80,
            constants.operationType.transfer.Id,
            source,
            destination
        );

        expect(impacts).toHaveLength(2);
        expect(impacts).toEqual(expect.arrayContaining([
            expect.objectContaining({
                Value: 80,
                Portfolio: source,
                ImpactType: constants.transactionImpactType.deduction.Id,
                OperationType: constants.transactionImpactOperationType.subtraction.Id,
                AppliedToValue: 1,
                IsOrigin: 1
            }),
            expect.objectContaining({
                Value: 80,
                Portfolio: destination,
                ImpactType: constants.transactionImpactType.deduction.Id,
                OperationType: constants.transactionImpactOperationType.addition.Id,
                AppliedToValue: 1,
                IsOrigin: 0
            })
        ]));
    });

    it('moves existing transfer impacts when the source or destination changes', () => {
        const previousSource = portfolio(10);
        const previousDestination = portfolio(20);
        const source = portfolio(30);
        const destination = portfolio(40);
        const oldImpacts: TransactionImpact[] = [
            {
                InternalId: 1,
                Id: 101,
                Value: 80,
                Portfolio: previousSource,
                PortfolioAttribute: null,
                ImpactType: constants.transactionImpactType.deduction.Id,
                OperationType: constants.transactionImpactOperationType.subtraction.Id,
                AppliedToValue: 1,
                IsOrigin: 1
            },
            {
                InternalId: 2,
                Id: 102,
                Value: 80,
                Portfolio: previousDestination,
                PortfolioAttribute: null,
                ImpactType: constants.transactionImpactType.deduction.Id,
                OperationType: constants.transactionImpactOperationType.addition.Id,
                AppliedToValue: 1,
                IsOrigin: 0
            }
        ];

        const impacts = ensureTransactionImpacts(
            oldImpacts,
            80,
            constants.operationType.transfer.Id,
            source,
            destination,
            previousSource,
            previousDestination
        );

        expect(impacts).toHaveLength(2);
        expect(impacts[0]).toMatchObject({Id: 101, Portfolio: source});
        expect(impacts[1]).toMatchObject({Id: 102, Portfolio: destination});
    });
});
