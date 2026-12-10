import {Alert} from "react-native";
import {Action} from "../enums/enums";
import * as I from "../interfaces/interfaces";
import {del, getPaginated, post, put} from "./api";
import {validateLogin} from "./helper.api";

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

export const getPortfolios = async (params: string) => {
    let response = {} as I.Response;
    response = await getPaginated(`Portfolio?${params}`);
    
    response = validateLogin(response);
    if (!response.isLogged)
        return response;

    if (!validateResponse(Action.Get, response)) return null;

    return response;
};

export const postPortfolio = async (data: I.Portfolio): Promise<I.Response> => {
    let response = {} as I.Response;

    response = await post('Portfolio', data);

    response = validateLogin(response);
    if (!response.isLogged)
        return response;
    
    if (!validateResponse(Action.Post, response)){
        response.data = null;
    }

    return response;
};

export const putPortfolio = async (data: I.Portfolio): Promise<I.Response> => {
    let response = {} as I.Response;
    response = await put(`Portfolio`, data);

    response = validateLogin(response);
    if (!response.isLogged)
        return response;
    
    if (!validateResponse(Action.Put, response)){
        response.data = null;
    }

    return response;
};

export const deletePortfolio = async (id: number) : Promise<I.Response> => {
    let response = {} as I.Response;
    response = await del(`Portfolio/${id}`);

    response = validateLogin(response);
    if (!response.isLogged)
        return response;
    
    validateResponse(Action.Delete, response);

    return response;
};