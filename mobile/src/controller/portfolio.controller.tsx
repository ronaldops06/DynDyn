import * as I from '../interfaces/interfaces';
import {
    deleteInternalPortfolio,
    deleteInternalPortfolioByExternalId,
    existsPortfolioRelationshipPortfolio,
    insertPortfolio,
    selectAllPortfolios,
    selectAllPortfoliosExcludingInternalIds,
    selectContAllPortfolios,
    selectPortfolioById,
    updatePortfolio
} from '../repository/portfolio.repository';
import {loadInternalCategory} from './category.controller';
import {loadSynchronizationByCreationsDateAndOperation, setLastSynchronization} from "./synchronization.controller";
import {constants} from "../constants";
import {deletePortfolio, getPortfolios, postPortfolio, putPortfolio} from "../services/portfolio.api";
import {Alert} from "react-native";
import {existsTransactionRelationshipPortfolio} from "../repository/transaction.repository";
import {selectTotalsByTreePortfolio} from "../repository/balance.repository";
import {getUserLoginEncrypt} from "../utils";
import {selectAttributeById} from "../repository/attribute.repository";
import {synchronizationAllAttribute} from "./attribute.controller";

/**
 * Método responsável por retornar a conta persistida internamente para ser utilizada como referência.
 * Se a conta ainda não estiver persistida irá criar.
 * Não é de responsabilidade deste método gerenciar a persistência da conta, somente assegurar a existência interna para
 * referência nas entidades mães.
 * @async
 * @param {I.Portfolio} portfolio - Objeto de conta externo
 * @returns {Promise<I.Portfolio>} - Promisse com o objeto da conta interno
 */
export const loadInternalPortfolio = async (portfolio: I.Portfolio): Promise<I.Portfolio> => {
    let login = await getUserLoginEncrypt();
    let internalPortfolio = await selectPortfolioById(login, portfolio.Id);
    if (internalPortfolio !== undefined)
        return internalPortfolio;

    if (!portfolio.Category)
        throw new Error(`Portfolio ${portfolio.Id} does not include a category.`);

    portfolio.Category = await loadInternalCategory(portfolio.Category);
    
    if (portfolio.ParentPortfolio)
        portfolio.ParentPortfolio = await loadInternalPortfolio(portfolio.ParentPortfolio);

    return insertPortfolio(login, portfolio);
}

export const loadAllPortfolioInternal = async (pageNumber: Number | null, groupsPortfolios:number[] | null, activated: boolean | null): Promise<I.Response> => {
    let response = {} as I.Response;

    let login = await getUserLoginEncrypt();
    response.isLogged = true;
    response.data = await selectAllPortfolios(login, groupsPortfolios, pageNumber as number, activated);
    
    for (let portfolio of response.data) {
        portfolio.BalanceTotals = await selectTotalsByTreePortfolio(login, portfolio.InternalId);
    }

    let totalRecords = await selectContAllPortfolios(login, groupsPortfolios);
    response.totalPages = Math.ceil(totalRecords/ constants.pageSize);

    return response;
}

export const loadAllPortfolioInternalExcludingInternalIds = async (pageNumber: number | null, excludedInternalIds: number[] | null, activated: boolean | null): Promise<I.Response> => {
    let response = {} as I.Response;

    let login = await getUserLoginEncrypt();
    response.isLogged = true;
    response.data = await selectAllPortfoliosExcludingInternalIds(login, excludedInternalIds, pageNumber, activated);

    for (let portfolio of response.data) {
        portfolio.BalanceTotals = await selectTotalsByTreePortfolio(login, portfolio.InternalId);
    }

    let totalRecords = await selectContAllPortfolios(login, null, excludedInternalIds);
    response.totalPages = Math.ceil(totalRecords / constants.pageSize);

    return response;
}

export const synchronizationAllPortfolio= async (): Promise<I.Response | null> => {
    console.log("inicio sync portfolio");
    let synchronization = await loadSynchronizationByCreationsDateAndOperation(null, null, constants.operations.portfolio);

    let params = `LastSyncDate=${synchronization.ExecutionDate.toISOString()}`;

    let response = await getPortfolios(params);

    if (response && !response.isLogged)
        return response;

    let portfolios = response?.data ?? [];

    let login = await getUserLoginEncrypt();
    for (const item of portfolios) {
        item.Category = await loadInternalCategory(item.Category);

        if (item.ParentPortfolio)
            item.ParentPortfolio = await loadInternalPortfolio(item.ParentPortfolio);

        for (const portfolioAttribute of item.Attributes ?? []) {
            const attribute = await selectAttributeById(login, portfolioAttribute.Attribute.Id);
            if (!attribute)
                throw new Error(`Atributo ${portfolioAttribute.Attribute.Id} do portfólio ${item.Id} não encontrado na base local.`);

            portfolioAttribute.Attribute.InternalId = attribute.InternalId;

            if (portfolioAttribute.AttributeOption) {
                const attributeOption = attribute.Options?.find(
                    option => option.Id === portfolioAttribute.AttributeOption?.Id
                );

                if (!attributeOption)
                    throw new Error(`Opção ${portfolioAttribute.AttributeOption.Id} do atributo ${portfolioAttribute.Attribute.Id} não encontrada na base local.`);

                portfolioAttribute.AttributeOption.InternalId = attributeOption.InternalId;
            }
        }

        let portfolio = await selectPortfolioById(login, item.Id);
        if (portfolio === undefined) {
            portfolio = await insertPortfolio(login, item);
        } else {
            item.InternalId = portfolio.InternalId;
            portfolio = await updatePortfolio(login, item);
        }
    }

    if (response?.isConnected)
        await setLastSynchronization(synchronization);
    console.log("fim sync portfolio");
    return response;
}

export const loadAllPortfolio = async (pageNumber: Number | null, groupsPortfolios:number[] | null, activated: boolean | null): Promise<I.Response> => {
    let response = await synchronizationAllAttribute();
    if (response && !response.isLogged)
        return response;

    response = await synchronizationAllPortfolio();
    if (response && !response.isLogged)
        return response;
    
    return await loadAllPortfolioInternal(pageNumber, groupsPortfolios, activated);
}

export const createPortfolio = async (portfolio: I.Portfolio): Promise<I.Response> => {
    let response = await postPortfolio(portfolio);

    if (response && !response.isLogged)
        return response;

    populateInternalFields(portfolio, response);

    if (response.data !== null) {
        let login = await getUserLoginEncrypt();
        portfolio = await insertPortfolio(login, response.data);
    }

    return response;
}

export const alterPortfolio = async (portfolio: I.Portfolio): Promise<I.Response> => {
    let response = await putPortfolio(portfolio);

    if (response && !response.isLogged)
        return response;

    if (!response?.success || response.data == null)
        return response;

    populateInternalFields(portfolio, response);

    let login = await getUserLoginEncrypt();
    portfolio = await updatePortfolio(login, response.data);

    return response;
}

const populateInternalFields = (portfolio: I.Portfolio, response: I.Response) => {
    if (portfolio.InternalId)
        response.data.InternalId = portfolio.InternalId;

    if (portfolio.Category !== null)
        response.data.Category.InternalId = portfolio.Category.InternalId;

    if (portfolio.ParentPortfolio !== null)
        response.data.ParentPortfolio.InternalId = portfolio.ParentPortfolio?.InternalId;

    for (const attribute of response.data.Attributes ?? []) {
        const attributeSrc = portfolio.Attributes?.find(
            item => item.Attribute.Id === attribute.Attribute.Id
        );
        if (!attributeSrc)
            throw new Error(`Portfolio attribute ${attribute.Attribute.Id} was not found in the submitted portfolio.`);
        attribute.Attribute.InternalId = attributeSrc.Attribute.InternalId;
    }

}

export const excludePortfolio = async (portfolioId: number, portfolioInternalId: number): Promise<I.Response> => {
    let response: I.Response = {} as I.Response;
    response.success = false;
    response.isLogged = true;

    let login = await getUserLoginEncrypt();
    if (await existsTransactionRelationshipPortfolio(login, portfolioInternalId)) {
        Alert.alert("Atenção!", "Não é possível excluir a conta, pois existem transações vinculadas a ela.");
        return response;
    }
    
    if (await existsPortfolioRelationshipPortfolio(login, portfolioInternalId)) {
        Alert.alert("Atenção!", "Não é possível excluir a conta, pois existem contas filhas relacionadas a ela.");
        return response;
    }

    response = await deletePortfolio(portfolioId);

    if (response && !response.isLogged)
        return response;

    if (response.data) {
        await deleteInternalPortfolio(portfolioInternalId);
    }

    return response;
}

export const processActionPortfolio = async (operation: string, id: number) => {
    let login = await getUserLoginEncrypt();

    if (operation === constants.acao.delete)
        await deleteInternalPortfolioByExternalId(login, id);
}