import React, {useRef, useState} from "react";
import {ActivityIndicator, SafeAreaView, ScrollView, Text, TouchableOpacity, View} from "react-native";
import {useFocusEffect} from "@react-navigation/native";

import UserIcon from "../../assets/user.svg";
import VisibilityIcon from "../../assets/visibility.svg";
import VisibilityOffIcon from "../../assets/visibility_off.svg";
import AccountIcon from '../../assets/account.svg';
import RuleIcon from '../../assets/rule.svg';
import CashRegisterIcon from '../../assets/cash-register.svg';
import CategoryIcon from '../../assets/category.svg';
import HistoryIcon from '../../assets/history.svg';
import DashboardIcon from '../../assets/dashboard.svg';
import PortfolioIcon from '../../assets/portfolio.svg';
import AttributeIcon from '../../assets/attribute.svg';
import PlusIcon from "../../assets/plus.svg";
import NextIcon from "../../assets/nav_next.svg";

import * as I from "../../interfaces/interfaces"
import {constants} from "../../constants";
import {getUserByStorage, validateLogin} from "../../utils";

import {loadAllPortfolioInternal} from "../../controller/portfolio.controller";
import {loadTotalsTransactions} from "../../controller/transaction.controller";
import {executeFullSynchronization} from "../../controller/synchronization.controller";

import {useTheme} from '../../contexts/ThemeContext';
import {getStyle} from "../../styles/styles";
import {getHomeStyle} from "./styles";

const Home = ({navigation, route}) => {
    const {theme} = useTheme();
    const style = getStyle(theme);
    const homeStyle = getHomeStyle(theme);

    const isFirstRender = useRef(true);
    const [loading, setLoading] = useState(false);
    const [user, setUser] = useState<I.User>({} as I.User);
    const [balanceTotal, setBalanceTotal] = useState<number>(0);
    const [portfolioTotal, setPortfolioTotal] = useState<number>(0);
    const [transactionTotals, setTransactionTotals] = useState<I.TransactionTotals>({} as I.TransactionTotals);
    const [showValue, setShowValue] = useState(false);

    useFocusEffect(
        React.useCallback(() => {
            const fetchData = async () => {
                let user = await getUserByStorage()
                setUser(user);

                await loadBalance();
            };

            fetchData();
        }, [])
    );

    const loadBalance = async () => {
        setLoading(true);

        let responsePortfolios = {} as I.Response;

        //Bloco para buscar do server ao abrir o app, assim irá carregar atualizações. Posteriormente só irá buscar internamente. 
        if (isFirstRender.current) {
            isFirstRender.current = false;

            //Carrega os portfólios somente para que possa buscar os saldos posteriormente, pois saldo depende de portfolio
            /*let responsePortfolios = await loadAllPortfolio(1, null);
            validateLogin(responsePortfolios, navigation);

            let response = await loadAllBalance(null);*/
            let response = await executeFullSynchronization();
            validateLogin(response, navigation);
        }

        let groupsPortfolios = [];
        groupsPortfolios.push(constants.portfolioGroupType.ativo.contasBancarias.Id);
        groupsPortfolios.push(constants.portfolioGroupType.passivo.contasBancarias.Id);

        //Carrega todos os portfólios para calcular o saldo geral e o saldo das contas bancárias
        responsePortfolios = await loadAllPortfolioInternal(null, null, null);

        setPortfolioTotal(sumBalanceTotal(responsePortfolios));
        setBalanceTotal(sumBalanceTotal(responsePortfolios, groupsPortfolios));

        //TODO: Futuramente o período deverá vir de configuração e não ser setado diretamente no código
        let date = new Date();
        let mountDateInicio = new Date(date.getFullYear(), date.getMonth(), 5, 0, 0, 0);
        let mountDateFim = new Date(date.getFullYear(), date.getMonth() + 1, 4, 23, 59, 59);
        let responseTotalsTransactions = await loadTotalsTransactions(mountDateInicio, mountDateFim, false, false);
        setTransactionTotals(responseTotalsTransactions);

        setLoading(false);
    };

    const sumBalanceTotal = (response: I.Response, groupsPortfolios?: number[]): number => {
        return response.data.reduce((soma, item) => {
            const matchesGroup = !groupsPortfolios || groupsPortfolios.includes(item.Group);
            return item.ParentPortfolio === null && matchesGroup
                ? soma + Number(item.BalanceTotals?.Value ?? 0)
                : soma;
        }, 0);
    };

    const handleIconUserClick = () => {
        navigation.navigate("UserAccount");
    }

    const renderValueTotal = () => {
        return showValue ? `R$ ${balanceTotal.toFixed(2)}` : <View style={homeStyle.valueHidden}/>;
    };

    const renderValueTotalProjection = (value: number) => {
        return showValue ? `R$ ${value.toFixed(2)}` : <View style={homeStyle.valueProjectionHidden}/>;
    };

    const handleShowValueClick = () => {
        setShowValue(!showValue);
    };

    const goTo = (screenName: string, param: any = null) => {
        if (param !== null) {
            navigation.navigate(screenName, param);
        } else {
            navigation.navigate(screenName);
        }
    };

    const goToChildren = (screenName: string, children: string, param: any) => {
        navigation.navigate(screenName, {
            screen: children,
            params: param
        });
    }

    return (
        <SafeAreaView style={[style.container, style.containerConsulta]}>
            <ScrollView style={style.scrollCadastro}>
                <View style={style.viewHeaderConsultaReduced}>
                    <View style={style.titleScreen}>
                        <View style={homeStyle.textUserArea}>
                            <Text style={homeStyle.textUser}>Olá, {user.Name}</Text>
                        </View>
                        <TouchableOpacity style={homeStyle.iconUser} onPress={handleIconUserClick}>
                            <UserIcon width="32" height="32" fill={theme.colors.primaryIcon}/>
                        </TouchableOpacity>
                    </View>
                </View>
                <View style={style.viewBodyConsultaLarger}>
                    <View style={homeStyle.areaBalance}>
                        <Text style={homeStyle.balanceLabelItem}>Seu Saldo Atual</Text>
                        <View style={homeStyle.balanceRow}>
                            {loading
                                ? <ActivityIndicator size="small" color={theme.colors.primaryTextColor}/>
                                : <Text
                                    style={[homeStyle.balanceTextItem, balanceTotal < 0 ? homeStyle.balanceTextNegative : homeStyle.balanceTextPositive]}>{renderValueTotal()}</Text>
                            }
                            <TouchableOpacity onPress={handleShowValueClick}>{showValue ?
                                <VisibilityOffIcon width={30} fill={theme.colors.primaryIconDashboard}/> :
                                <VisibilityIcon width={30} fill={theme.colors.primaryIconDashboard}/>}
                            </TouchableOpacity>
                        </View>
                        <Text style={homeStyle.balanceTextInfo}>Valores pendentes e saldo projetado após
                            consolidação</Text>
                        <View style={homeStyle.balanceRow}>
                            <View style={homeStyle.balanceCard}>
                                <Text style={homeStyle.balanceLabelCardItem}>Receita</Text>
                                {!loading
                                    ? <Text
                                        style={[homeStyle.balanceTextItemSecondary, homeStyle.balanceTextPositive]}>{renderValueTotalProjection(transactionTotals?.Credit ?? 0)}</Text>
                                    : null
                                }
                            </View>
                            <View style={homeStyle.balanceCard}>
                                <Text style={homeStyle.balanceLabelCardItem}>Despesa</Text>
                                {!loading
                                    ? <Text
                                        style={[homeStyle.balanceTextItemSecondary, homeStyle.balanceTextNegative]}>{renderValueTotalProjection(transactionTotals?.Debit ?? 0)}</Text>
                                    : null
                                }
                            </View>
                            <View style={homeStyle.balanceCard}>
                                <Text style={homeStyle.balanceLabelCardItem}>Projeção</Text>
                                {!loading
                                    ? <Text
                                        style={[homeStyle.balanceTextItemSecondary,
                                            (balanceTotal + transactionTotals?.Credit - transactionTotals?.Debit) >= 0
                                                ? homeStyle.balanceTextPositive
                                                : homeStyle.balanceTextNegative]}>
                                        {renderValueTotalProjection(balanceTotal + transactionTotals?.Credit - transactionTotals?.Debit)}
                                    </Text>
                                    : null
                                }
                            </View>
                        </View>
                    </View>
                    <View style={homeStyle.areaFeatures}>
                        <View style={homeStyle.featureRow}>
                            <TouchableOpacity
                                style={homeStyle.featureItem}
                                onPress={() => goTo('Transaction')}>
                                <View style={homeStyle.row}>
                                    <CashRegisterIcon width="28" height="28" fill={theme.colors.quaternaryIcon}/>
                                    <TouchableOpacity
                                        style={homeStyle.featureButtonPlus}
                                        onPress={() => goToChildren('Home', 'TransactionCreate', {
                                            isEditing: false,
                                            data: null,
                                            sourceScreen: 'Home'
                                        })}>
                                        <PlusIcon width="28" height="28" fill={theme.colors.quaternaryIcon}/>
                                    </TouchableOpacity>
                                </View>
                                <Text style={homeStyle.featureTextItem}>Transação</Text>
                                <Text style={homeStyle.featureSubTextItem}>Gerencie suas receitas e despesas</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={homeStyle.featureItem}
                                onPress={() => goTo('Dashboard', null)}>
                                <DashboardIcon width="28" height="28" fill={theme.colors.primaryIconDashboard}/>
                                <Text style={homeStyle.featureTextItem}>Dashboard</Text>
                                <Text style={homeStyle.featureSubTextItem}>Acompanhe seu patrimônio</Text>
                            </TouchableOpacity>
                        </View>
                        <View style={homeStyle.featureRow}>
                            <TouchableOpacity
                                style={homeStyle.auxiliaryItem}
                                onPress={() => goTo('Account', {actionNavigation: constants.actionNavigation.reload})}>
                                <View style={homeStyle.auxiliaryIconItem}>
                                    <AccountIcon width="32" height="32" fill={theme.colors.primaryIconDashboard}/>
                                </View>
                                <Text style={homeStyle.auxiliaryTextItem}>Conta</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={homeStyle.auxiliaryItem}
                                onPress={() => goTo('Operation', {actionNavigation: constants.actionNavigation.reload})}>
                                <View style={homeStyle.auxiliaryIconItem}>
                                    <HistoryIcon width="32" height="32" fill={theme.colors.primaryIconDashboard}/>
                                </View>
                                <Text style={homeStyle.auxiliaryTextItem}>Operação</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={homeStyle.auxiliaryItem}
                                onPress={() => goTo('Category')}>
                                <View style={homeStyle.auxiliaryIconItem}>
                                    <CategoryIcon width="32" height="32" fill={theme.colors.primaryIconDashboard}/>
                                </View>
                                <Text style={homeStyle.auxiliaryTextItem}>Categoria</Text>
                            </TouchableOpacity>
                        </View>
                        <View style={homeStyle.featureRow}>
                            <TouchableOpacity
                                style={homeStyle.auxiliaryItem}
                                onPress={() => goTo('TotalizerRole')}>
                                <View style={homeStyle.auxiliaryIconItem}>
                                    <RuleIcon width="32" height="32" fill={theme.colors.primaryIconDashboard}/>
                                </View>
                                <Text style={homeStyle.auxiliaryTextItem}>Regras de Totalizadores</Text>
                            </TouchableOpacity>
                            {user.Role === constants.userRoleAdmin &&
                                <TouchableOpacity
                                    style={homeStyle.auxiliaryItem}
                                    onPress={() => goTo('Attribute')}>
                                    <View style={homeStyle.auxiliaryIconItem}>
                                        <AttributeIcon width="32" height="32" color={theme.colors.quintenaryIcon}/>
                                    </View>
                                    <Text style={homeStyle.auxiliaryTextItem}>Atributos</Text>
                                </TouchableOpacity>
                            }
                        </View>
                    </View>
                    {user.Role === constants.userRoleAdmin &&
                        <View style={homeStyle.areaDashboard} onTouchEndCapture={() => goTo('Portfolio')}>
                            <View style={homeStyle.row}>
                                <PortfolioIcon width="32" height="32" fill={theme.colors.primaryIconDashboard}/>
                                <Text style={homeStyle.textDashboard}>R$ {portfolioTotal.toFixed(2)}</Text>
                            </View>
                            <NextIcon style={homeStyle.iconNext} width="40" height="40"
                                      fill={theme.colors.primaryIconDashboard}/>
                        </View>
                    }
                    <View style={homeStyle.areaChart}>
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

export default Home;