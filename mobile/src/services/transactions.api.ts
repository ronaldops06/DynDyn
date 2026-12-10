import { Alert } from 'react-native';
import { Action } from '../enums/enums';
import * as I from '../interfaces/interfaces';
import {del, get, getPaginated, post, put} from './api';
import {validateLogin} from "./helper.api";

const formatTransactionForApi = (transaction: I.Transaction): Record<string, unknown> => ({
    ...transaction,
    Impacts: transaction.Impacts?.map(impact => ({
        ...impact,
        IsOrigin: impact.IsOrigin === 1,
        AppliedToValue: impact.AppliedToValue === 1
    })),
    ParentTransaction: transaction.ParentTransaction
        ? formatTransactionForApi(transaction.ParentTransaction)
        : transaction.ParentTransaction
});

const formatTransactionFromApi = (transaction: I.Transaction): I.Transaction => ({
    ...transaction,
    Impacts: transaction.Impacts?.map(impact => ({
        ...impact,
        IsOrigin: impact.IsOrigin ? 1 : 0,
        AppliedToValue: impact.AppliedToValue ? 1 : 0
    })),
    ParentTransaction: transaction.ParentTransaction
        ? formatTransactionFromApi(transaction.ParentTransaction)
        : transaction.ParentTransaction
});

export const validateResponse = (
    _action: Action,
    response: I.Response
) => {
    if (!response.success) {
        Alert.alert("Erro!", response.error);
        return false;
    }

    return true;
};

export const getTransactions = async (params: string) => {
    let response = {} as I.Response;
    response = await getPaginated(`Transaction?${params}`);

    response = validateLogin(response);
    if (!response.isLogged)
        return response;
    
    if (!validateResponse(Action.Get, response)) return null;

    if (Array.isArray(response.data)) {
        response.data = response.data.map(formatTransactionFromApi);
    }

    return response;
};

export const getTotalsTransactions = async (params: string) => {

    let response = {} as I.Response;
    response = await get(`Transaction/Totais?${params}`);

    response = validateLogin(response);
    if (!response.isLogged)
        return response;
    
    if (!validateResponse(Action.Get, response)) return null;

    return response;
};

export const postTransaction = async (data: I.Transaction): Promise<I.Response> => {
    let response = {} as I.Response;

    response = await post('Transaction', formatTransactionForApi(data));

    response = validateLogin(response);
    if (!response.isLogged)
        return response;
    
    if (!validateResponse(Action.Post, response)){
        response.data = null;
    } else if (response.data) {
        response.data = formatTransactionFromApi(response.data);
    }

    return response;
};

export const postRecurringTransactions = async (params: string): Promise<I.Response>  => {

    let response = {} as I.Response;
    response = await post(`Transaction/recurring?${params}`);

    response = validateLogin(response);
    if (!response.isLogged)
        return response;

    if (!validateResponse(Action.Post, response)) 
        response.data = null;

    return response;
};

export const putTransaction = async (data: I.Transaction): Promise<I.Response> => {
    let response = {} as I.Response;
    
    response = await put(`Transaction`, formatTransactionForApi(data));

    response = validateLogin(response);
    if (!response.isLogged)
        return response;
    
    if (!validateResponse(Action.Put, response)){
        response.data = null;
    } else if (response.data) {
        response.data = formatTransactionFromApi(response.data);
    }

    return response;
};

export const deleteTransaction = async (id: number): Promise<I.Response> => {
    let response = {} as I.Response;
    response = await del(`Transaction/${id}`);

    response = validateLogin(response);
    if (!response.isLogged)
        return response;
    
    validateResponse(Action.Delete, response);
    
    return response;
};