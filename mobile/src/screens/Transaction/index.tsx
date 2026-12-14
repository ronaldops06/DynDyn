import React, {useEffect, useRef, useState, useMemo} from 'react';
import {Alert, Text, TouchableOpacity, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import _ from 'lodash';
import CustomScroll from "../../components/CustomScroll";
import CenterModal from "../../components/Modal/CenterModal";
import MonthYearSelector from "../../components/MonthYearPicker";
import {PageProcess} from "../../components/Page";
import {showSuccessToast} from "../../components/toast";
import {constants as pageConstants} from "../../components/Page/constants";
import NavNextIcon from '../../assets/nav_next.svg';
import NavPrevIcon from '../../assets/nav_prev.svg';
import CurrencyExchangeIcon from '../../assets/currency_exchange.svg';
import CashRegisterIcon from "../../assets/cash-register.svg";

import * as I from '../../interfaces/interfaces';
import {Situation, TypesTransaction} from '../../enums/enums';
import {filterDynamic, hasAnyFilter, validateLogin} from "../../utils";
import {constants} from "../../constants";
import {formatSaoPauloDateTime, parseSaoPauloDateTime} from "../../dateTime";

import {alterTransactionStatusFromList, excludeTransactionFromList, executeRecurringTransaction, generateTotalsTransactions, loadAllTransactionsViewInternal, loadAndPersistAllView} from '../../controller/transaction.controller';
import TransactionItem from "./TransactionItem";
import Filter from './Filter';

import {useTheme} from '../../contexts/ThemeContext';
import {getStyle} from '../../styles/styles';
import {getTransactionStyle} from './styles';
import { CustomAlert } from "../../components/CustomAlert";

const months = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro'
];

const Transaction = ({navigation, route}: {navigation: any, route: any}) => {
    const {theme} = useTheme();
    const style = getStyle(theme);
    const transactionStyle = getTransactionStyle(theme);

    const [loading, setLoading] = useState(false);
    const [showMonthYearSelector, setShowMonthYearSelector] = useState(false);
    const [draftMonth, setDraftMonth] = useState(0);
    const [draftYear, setDraftYear] = useState(0);
    const isSynchronizingTransactions = useRef(false);
    const isFirstRender = useRef(true);
    const [filter, setFilter] = useState<I.TransactionFilter>({} as I.TransactionFilter);
    const [transactions, setTransactions] = useState<I.TransactionView[]>([]);
    const [transactionsGroup, setTransactionsGroup] = useState<I.TransactionsGroup[]>([]);
    const [transactionTotals, setTransactionTotals] = useState<I.TransactionTotals>({} as I.TransactionTotals);
    const [selectedYear, setSelectedYear] = useState(0);
    const [selectedMonth, setSelectedMonth] = useState(0);
    const [pageNumber, setPageNumber] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [typeSelected, setTypeSelected] = useState(-1);
    const [isScrolling, setIsScrolling] = useState(false);
    const [isLoadInternal, setIsLoadInternal] = useState(false);
    const [isSelectionMode, setIsSelectionMode] = useState(false);

    useFocusEffect(
        React.useCallback(() => {
            if (route.params?.actionNavigation === constants.actionNavigation.reload) {
                isFirstRender.current = false;
                setIsLoadInternal(true);
                setTransactions([]);
            }
        }, [route.params?.actionNavigation])
    );

    const appendTransactions = (data: I.TransactionView[]) => {
        if (data.length > 0) {
            setTransactions(prevTransactions => [...prevTransactions, ...data]);
        }
    };

    const loadTransactions = async (page: number, loadTotals: boolean = true) => {
        if (!isLoadInternal && isSynchronizingTransactions.current) {
            return;
        }

        setLoading(true);

        try {
            if (selectedYear != 0) {

                let mountDateInicio = new Date(selectedYear, selectedMonth, 5, 0, 0, 0);
                let mountDateFim = new Date(selectedYear, selectedMonth + 1, 4, 23, 59, 59);

                let responseTransactions: I.Response;

                if (isLoadInternal) {
                    responseTransactions = await loadAllTransactionsViewInternal(mountDateInicio, mountDateFim, page);
                } else {
                    isSynchronizingTransactions.current = true;
                    try {
                        responseTransactions = await loadAndPersistAllView(mountDateInicio, mountDateFim, page);
                    } finally {
                        isSynchronizingTransactions.current = false;
                    }
                    validateLogin(responseTransactions, navigation);
                }

                setTotalPages(responseTransactions?.totalPages ?? 1);
                const data = responseTransactions?.data ?? [];
                appendTransactions(data);

                /*if (loadTotals) {
                    calculeTotals(transactions);
                }*/
            }
        } finally {
            setIsLoadInternal(false);
            setLoading(false);
        }
    };

    useEffect(() => {
        let today = new Date();
        setDate(today);
    }, []);

    /*Se clicar várias vezes na troca de datas essa lógica faz com que não seja efetuado a busca em todas as trocas de 
    datas, o "debounce" faz com que aguarde para executar a função e se for chamada novamente enquanto o tempo não acabou
    cancela a chamada anterior e começa a aguardar novamente.*/
    const updateTransactions = _.debounce(() => {
        setTransactions([]);
    }, 500);

    useEffect(() => {
        updateTransactions();

        return () => updateTransactions.cancel();
    }, [selectedYear, selectedMonth]);

    useEffect(() => {
        //Faz com que não execute na abertura da tela (renderização)
        if (isFirstRender.current) {
            isFirstRender.current = false;
        } else {
            if (transactions.length === 0) {
                setPageNumber(1);
                loadTransactions(1);
            } else {
                getTransactionsGroupByDate();
            }
        }
    }, [transactions])

    useEffect(() => {
        if (transactions?.length !== 0) {
            setIsLoadInternal(true);
            loadTransactions(pageNumber, false);
        }
    }, [pageNumber]);

    const getTransactionsGroupByDate = () => {
        let transactionsGroup: I.TransactionsGroup[] = [] as I.TransactionsGroup[];

        transactions.map((item) => {
            const formattedDate = formatSaoPauloDateTime(item.DataCriacao)?.split(" ")[0];
            if (!formattedDate)
                throw new Error(`Transaction ${item.Id} has no creation date.`);

            const index = transactionsGroup.findIndex(x => x.date === formattedDate);
            if (index >= 0) {
                transactionsGroup[index].transactions.push(item);
            } else {
                transactionsGroup.push({date: formattedDate, transactions: [item]});
            }
        });

        setTransactionsGroup(transactionsGroup);
    }

    const sortingData = (transactions: I.TransactionView[]): I.TransactionView[] => {

        let unconsolidated = [...transactions.filter(x => !x.Consolidated).sort((a, b) =>
            parseSaoPauloDateTime(a.DataCriacao).getTime() - parseSaoPauloDateTime(b.DataCriacao).getTime()
        )];

        let consolidated = [...transactions.filter(x => x.Consolidated).sort((a, b) =>
            parseSaoPauloDateTime(b.DataCriacao).getTime() - parseSaoPauloDateTime(a.DataCriacao).getTime()
        )];

        return [...unconsolidated, ...consolidated];
    }

    const filterData = (): I.TransactionView[] => {
        let result = transactions.filter((item) => {
            return typeSelected != -1 ? item.Operation.Type == typeSelected : item;
        });

        if (filter.Situation !== undefined && filter.Situation !== Situation.All) {
            result = result.filter(item => {
                return filter.Situation !== Situation.All ? item.Consolidated === (filter.Situation === Situation.Consolidated) : item;
            });
        }

        if (filter.CategoryId) {
            result = result.filter(item => {
                return filter.CategoryId !== 0 ? item.Operation.Category.Id === filter.CategoryId : item;
            })
        }

        if (filter.OperationId) {
            result = result.filter(item => {
                return filter.OperationId !== 0 ? item.Operation.Id === filter.OperationId : item;
            })
        }

        if (filter.PortfolioId) {
            result = result.filter(item => {
                return filter.PortfolioId !== 0 ?
                    item.Portfolio.Id === filter.PortfolioId || item.DestinationPortfolio?.Id === filter.PortfolioId :
                    item;
            })
        }

        if (filter.ValueFilter) {
            result = filterDynamic(result, i => i.Value, filter.ValueFilter.Operator, filter.ValueFilter.Value);
        }

        if (filter.Search && filter.Search !== "") {
            result = result.filter(item => {
                return item.Operation.Name.toLowerCase().includes(filter.Search) ||
                    item.Observation.toLowerCase().includes(filter.Search);
            })
        }
       
        return result;
    }
    
    const calculeTotals = async (): Promise<void> => {

        if (isSelectionMode) {
            return;
        }

        let responseTotalsRev = await generateTotalsTransactions(filteredTransactions, constants.totalizerCode.transactionRevenue.Id);
        let responseTotalsExp = await generateTotalsTransactions(filteredTransactions, constants.totalizerCode.transactionExpense.Id);

        let responseTotals = responseTotalsRev;
        responseTotals.CreditTotal += responseTotalsExp.CreditTotal;
        responseTotals.DebitTotal += responseTotalsExp.DebitTotal;
   
        setTransactionTotals(responseTotals);
    }

    const filteredTransactions = useMemo(():I.TransactionView[]  => {
        return sortingData(filterData());
    }, [transactions, transactions.length > 0, filter, typeSelected]);

    useEffect(() => {
        calculeTotals();
    }, [filteredTransactions, !isSelectionMode]);

    const handleLeftDateClick = () => {
        let mountDate = new Date(selectedYear, selectedMonth, 1);
        mountDate.setMonth(mountDate.getMonth() - 1);
        setDate(mountDate);
    };

    const handleRightDateClick = () => {
        let mountDate = new Date(selectedYear, selectedMonth, 1);
        mountDate.setMonth(mountDate.getMonth() + 1);
        setDate(mountDate);
    };

    const handleRecurringAndInstallmentPaymentsClick = async () => {

        Alert.alert("Atenção!",
            "Serão geradas as transações recorrentes e as transações de parcelas para o mês atual. Deseja continuar?",
            [
                {
                    text: "Não",
                    style: "cancel"
                },
                {
                    text: "Sim",
                    onPress: async () => {
                        setIsLoadInternal(false);
                        let mountDateInicio = new Date(selectedYear, selectedMonth, 5, 0, 0, 0);
                        var response = await executeRecurringTransaction(mountDateInicio);

                        validateLogin(response, navigation);
                        if (response.success)
                            showSuccessToast("Transações recorrentes e parcelas geradas com sucesso.");

                        setTransactions([]);
                    }
                }
            ],
            {cancelable: false}
        );
    };

    const handleTransactionItemClick = (data: I.TransactionView) => {
        if (!isScrolling) {
            if (isSelectionMode)
                validateAndAddSelectedItem(data);
            else {
                navigation.navigate("Transaction", {
                    screen: 'TransactionCreate',
                    params: {isEditing: true, internalId: data.InternalId, sourceScreen: 'Transaction'}
                });
            }
        }
    }

    const handleTransactionLongItemClick = (data: I.TransactionView) => {
        if (!isScrolling) {
            if (!isSelectionMode) {
                setTransactionTotals(prev => ({
                    ...prev,
                    Credit: 0,
                    Debit: 0
                }));
            }

            setIsSelectionMode(true);
            validateAndAddSelectedItem(data);
        }
    }

    const validateAndAddSelectedItem = (data: I.TransactionView) => {

        data.IsSelectedItem = !data.IsSelectedItem;
        setTransactions((prevTransactions) =>
            prevTransactions.map((item) =>
                item.Id === data.Id ? data : item
            )
        );

        let valor = data.IsSelectedItem ? data.Value : data.Value * -1;

        setTransactionTotals(prev => ({
            ...prev,
            Credit: prev.Credit + (data.Operation.Type === constants.operationType.revenue.Id ? valor : 0),
            Debit: prev.Debit + (data.Operation.Type === constants.operationType.expense.Id ? valor : 0)
        }));
    }

    const onSwipeLeft = async (data: I.TransactionView) => {
        await CustomAlert("Atenção!",
            "Esta transação será Excluída. Deseja continuar?",
            async () => {
                let response = await excludeTransactionFromList(data.InternalId);
                validateLogin(response, navigation);

                if (response.success) {
                    showSuccessToast("Transação excluída com sucesso.");
                    setIsLoadInternal(true);
                    setTransactions([]);
                }
            });
    }

    const onSwipeRight = async (data: I.TransactionView) => {
        await CustomAlert("Atenção!",
            "Esta transação terá o status alterado. Deseja continuar?",
            async () => {
                let consolidated = !data.Consolidated;
                let response = await alterTransactionStatusFromList(data.InternalId, consolidated);
                validateLogin(response, navigation);

                //Atualiza a transação alterada para que fique certa na tela e não seja necessário recarregar
                if (response.success) {
                    setTransactions(prevTransactions =>
                        prevTransactions.map(item =>
                            item.InternalId === data.InternalId
                                ? {...item, Consolidated: consolidated}
                                : item
                        )
                    );
                }
            });
    }

    const handleNewClick = () => {
        navigation.navigate("Transaction", {
            screen: 'TransactionCreate',
            params: {isEditing: false, internalId: null, sourceScreen: 'Transaction'}
        });
    }

    const handleDeselectClick = () => {
        setTransactions((prevTransactions) =>
            prevTransactions.map((item) => ({
                    ...item, IsSelectedItem: false
                })
            )
        );

        /*setTransactionTotals(prev => ({
            ...prev,
            Credit: prev?.CreditTotal ?? 0,
            Debit: prev?.DebitTotal ?? 0
        }));*/

        setIsSelectionMode(false);
    }
    
    const setDate = (date: Date) => {
        setSelectedYear(date.getFullYear());
        setSelectedMonth(date.getMonth());
    }

    const handleMonthYearSelectorOpen = () => {
        setDraftMonth(selectedMonth);
        setDraftYear(selectedYear);
        setShowMonthYearSelector(true);
    }

    const handleMonthYearSelectorApply = () => {
        setDate(new Date(draftYear, draftMonth, 1));
        setShowMonthYearSelector(false);
    }

    return (
        <PageProcess
            headerType={pageConstants.headerType.process}
            bodyType={pageConstants.bodyType.process}
            title={"Transações"}
            helpType={"transaction"}
            iconTitle={<CashRegisterIcon style={{opacity: 1}} width="24" height="24" fill={theme.colors.primaryIcon}/>}
            isSelectionMode={isSelectionMode}
            onDeselectClick={handleDeselectClick}
            onNewClick={handleNewClick}
            titleActions={
                <TouchableOpacity style={style.titleScreenMoreInfo}
                                  onPress={handleRecurringAndInstallmentPaymentsClick}>
                    <CurrencyExchangeIcon width="22" height="22" fill={theme.colors.primaryIcon}/>
                </TouchableOpacity>
            }
            headerContent={
                <View style={transactionStyle.viewSelectDate}>
                    <TouchableOpacity onPress={handleLeftDateClick} disabled={loading || isSelectionMode}
                                      style={transactionStyle.buttonPrev}>
                        <NavPrevIcon width="35" height="35" fill={theme.colors.primaryIcon}/>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={transactionStyle.viewDateTitle}
                        onPress={handleMonthYearSelectorOpen}
                        disabled={loading || isSelectionMode}
                    >
                        <Text style={transactionStyle.textDateTitle}>{months[selectedMonth]} {selectedYear}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleRightDateClick} disabled={loading || isSelectionMode}
                                      style={transactionStyle.buttonNext}>
                        <NavNextIcon width="35" height="35" fill={theme.colors.primaryIcon}/>
                    </TouchableOpacity>
                </View>
            }
            topBodyArea={
                <View style={transactionStyle.viewTotais}>
                    <View style={transactionStyle.cardTotais}
                          onTouchEndCapture={() => setTypeSelected(TypesTransaction.Revenue)}>
                        <Text
                            style={[transactionStyle.textLabelTotais, transactionStyle.textLabelReceita]}>Receita</Text>
                        <Text
                            style={[transactionStyle.textTotais, transactionStyle.textReceita]}>R$ {transactionTotals?.Credit?.toFixed(2)}</Text>
                    </View>
                    <View style={transactionStyle.cardTotais}
                          onTouchEndCapture={() => setTypeSelected(TypesTransaction.Expense)}>
                        <Text
                            style={[transactionStyle.textLabelTotais, transactionStyle.textLabelDespesa]}>Despesa</Text>
                        <Text
                            style={[transactionStyle.textTotais, transactionStyle.textDespesa]}>R$ {transactionTotals?.Debit?.toFixed(2)}</Text>
                    </View>
                    <View style={transactionStyle.cardTotais}
                          onTouchEndCapture={() => setTypeSelected(-1)}>
                        <Text style={[transactionStyle.textLabelTotais, transactionStyle.textLabelSaldo]}>Saldo</Text>
                        <Text
                            style={[transactionStyle.textTotais, transactionStyle.textSaldo]}>R$ {((transactionTotals?.Credit ?? 0) - (transactionTotals?.Debit ?? 0)).toFixed(2)}</Text>
                        <Text
                            style={[transactionStyle.textPersentTotais, transactionStyle.textSaldo]}>{(transactionTotals?.Credit ? ((transactionTotals?.Credit ?? 0) - (transactionTotals?.Debit ?? 0)) * 100 / (transactionTotals?.Credit ?? 0) : 0).toFixed(2)}%</Text>
                    </View>
                </View>
            }
            renderFilters={(closeModal) => (
                <Filter
                    filter={filter}
                    setFilter={setFilter}
                    onClose={closeModal}
                />
            )}
            filterActivated={hasAnyFilter(filter)}
        >
            <>
                <CustomScroll
                    data={filteredTransactions}
                    loading={loading}
                    totalPages={totalPages}
                    pageNumber={pageNumber}
                    handlePageNumber={setPageNumber}
                    handleScrolling={setIsScrolling}
                    styles={transactionStyle.scroll}
                    renderItem={({item}) => (
                        <TransactionItem
                            data={item}
                            isSelectionMode={isSelectionMode}
                            onPress={handleTransactionItemClick}
                            onSwipeLeft={onSwipeLeft}
                            onSwipeRight={onSwipeRight}
                            onLongPress={handleTransactionLongItemClick}/>
                    )}
                />
                <CenterModal
                    show={showMonthYearSelector}
                    setShow={setShowMonthYearSelector}
                    textButtonOk="Aplicar"
                    onPressOk={handleMonthYearSelectorApply}
                >
                    <MonthYearSelector
                        text="Mês de referência"
                        month={draftMonth}
                        year={draftYear}
                        onMonthChange={setDraftMonth}
                        onYearChange={setDraftYear}
                    />
                </CenterModal>
            </>
        </PageProcess>
    );
}

export default Transaction;