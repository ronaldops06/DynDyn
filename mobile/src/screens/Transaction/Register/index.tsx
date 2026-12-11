import React, {useCallback, useEffect, useState} from 'react';
import {ActivityIndicator, Alert, Text, TouchableOpacity, View} from 'react-native';
import Toast from 'react-native-toast-message';
import DateTimePicker, {DateTimePickerEvent} from '@react-native-community/datetimepicker';
import Moment from 'moment';
import CurrencyInput from 'react-native-currency-input';
import ButtonSelectBar, {ButtonsSelectedProps} from '../../../components/ButtonSelectBar';
import {useFocusEffect} from "@react-navigation/native";
import {PageRegister} from "../../../components/Page";
import TextInput from '../../../components/CustomTextInput';
import Calculator from "../../../components/Calculator";
import AuxiliaryButton from "../../../components/AuxiliaryButton";
import Select from "../../../components/Select";
import CheckBox from "../../../components/CheckBox";
import ClockIcon from '../../../assets/clock.svg';
import TodayIcon from '../../../assets/today.svg';
import HistoryIcon from '../../../assets/history.svg';
import CalculatorIcon from '../../../assets/calculate.svg';

import * as I from '../../../interfaces/interfaces';
import {TypesCategory, TypesTransaction} from '../../../enums/enums';
import {constants} from "../../../constants";
import {getCurrentStack, getDate, getUserByStorage, toLocalDate, validateLogin, validateSuccess} from "../../../utils";

import {
    alterTransaction,
    createTransaction,
    excludeTransaction,
    loadTransactionByInternalId
} from '../../../controller/transaction.controller';
import {loadAllCategoryInternal} from "../../../controller/category.controller";
import {loadAllPortfolioInternal} from "../../../controller/portfolio.controller";
import OperationModal from '../OperationModal';

import {useTheme} from '../../../contexts/ThemeContext';
import {getStyleCadastro} from '../../../styles/styles.cadastro';
import {getTransactionCreateStyle} from './styles';
import {CustomAlert} from "../../../components/CustomAlert";
import Box from "../../../components/Box";
import {ensureTransactionImpacts} from "../transaction-utils";

const TransactionCreate = ({navigation, route}: { navigation: any, route: any }) => {
    const {theme} = useTheme();
    const styleCadastro = getStyleCadastro(theme);
    const transactionCreateStyle = getTransactionCreateStyle(theme);

    const stepInput = React.useRef<any>(null);

    const paramTransactionInternalId = route.params?.internalId ?? 0;
    const paramIsEditing = route.params?.isEditing ?? false;
    const baseOperation = {} as I.Operation;

    const [user, setUser] = useState<I.User>({} as I.User);
    const [stack, setStack] = useState<string>("");
    const [loading, setLoading] = useState(false);
    const [isLoadingLists, setIsLoadingLists] = useState(true);
    const [isLoadingTransaction, setIsLoadingTransaction] = useState(paramIsEditing);
    const [typeSelected, setTypeSelected] = useState(2);
    const [showDate, setShowDate] = useState(false);
    const [mode, setMode] = useState<'date' | 'time'>('date');
    const [categories, setCategories] = useState<I.Category[]>([]);
    const [portfolios, setPortfolios] = useState<I.Portfolio[]>([]);
    const [transactionId, setTransactionId] = useState(0);
    const [transactionInternalId, setTransactionInternalId] = useState(0);
    const [isEditing, setIsEditing] = useState(paramIsEditing);
    const [transaction, setTransaction] = useState<I.Transaction | null>(null);
    const [valueValue, setValueValue] = useState(0);
    const [operation, setOperation] = useState<I.Operation>(baseOperation);
    const [valueDescription, setValueDescription] = useState("");
    const [valueDate, setValueDate] = useState("");
    const [valueTime, setValueTime] = useState("");
    const [valueCategory, setValueCategory] = useState(0);
    const [valuePortfolio, setValuePortfolio] = useState(0);
    const [valueDestPortfolio, setValueDestPortfolio] = useState(0);
    const [valueNote, setValueNote] = useState("");
    const [valueConsolidated, setValueConsolidated] = useState(false);
    const [isRecurrent, setIsRecurrent] = useState<boolean>(false);
    const [isPaindInstallments, setIsPaindInstallments] = useState<boolean>(false);
    const [installment, setInstallment] = useState(1);
    const [valueTimes, setValueTimes] = useState(1);
    const [incidences, setIncidences] = useState<I.TransactionImpact[] | null>(null);
    const [showModal, setShowModal] = useState(false);
    const [showCalculator, setShowCalculator] = useState(false);

    useFocusEffect(
        useCallback(() => {
            if (route.params?.referenceId !== undefined) {
                let reference = route.params?.reference;

                if (reference === constants.operations.category) {
                    getCategories();

                    setValueCategory(route.params?.referenceId);
                } else if (reference === constants.operations.portfolio) {
                    getPortifolios();

                    setValuePortfolio(route.params?.referenceId);
                }
            }
            if (route.params?.incidences) {
                setIncidences(route.params?.incidences);
            }
        }, [
            route.params?.actionNavigation,
            route.params?.reference,
            route.params?.referenceId,
        ])
    );

    useEffect(() => {
        const fetchData = async () => {
            let user = await getUserByStorage()
            setUser(user);
        }
        fetchData();
        setIsEditing(paramIsEditing);
        setTransactionInternalId(paramTransactionInternalId);

        if (paramIsEditing) {
            void loadDataSreen();
        }
        void getLists();

        const tab = getCurrentStack(navigation);
        setStack(tab);
    }, [])

    useEffect(() => {
        if (!isLoadingLists && !isLoadingTransaction)
            stepInput.current?.focus();
    }, [isLoadingLists, isLoadingTransaction]);

    useEffect(() => {
        setMode('date');
        if (!paramIsEditing) {
            setValueDate(Moment(new Date()).format('DD/MM/YYYY'))
            setValueTime(Moment(new Date()).format('HH:mm:ss'));
            clearOperation();
            setIncidences(null);
        }

        if (paramIsEditing)
            return;

        if (typeSelected == TypesTransaction.Transference) {
            setOperationDefault();
            setValueConsolidated(true);
        } else {
            setValueConsolidated(false);
            setValueCategory(0);
            setValueDestPortfolio(0);
        }
        stepInput.current?.focus();
    }, [typeSelected]);

    useEffect(() => {
        if (isLoadingLists)
            return;

        if (route.params?.reference !== constants.operations.portfolio)
            return;

        const referenceId = route.params?.referenceId;
        if (referenceId && portfolios.some(item => item.Id === referenceId))
            setValuePortfolio(referenceId);
    }, [isLoadingLists, portfolios, route.params?.reference, route.params?.referenceId]);

    const getLists = async () => {
        setIsLoadingLists(true);
        try {
            await getCategories();
            await getPortifolios();
        } finally {
            setIsLoadingLists(false);
        }
    }

    const getCategories = async () => {
        let responseCategories = await loadAllCategoryInternal(TypesCategory.Operation, null, true);
        validateLogin(responseCategories, navigation);
        setCategories(responseCategories?.data ?? []);
    }

    const getPortifolios = async () => {
        let groupsPortfolios = [];
        groupsPortfolios.push(constants.portfolioGroupType.ativo.contasBancarias.Id);
        groupsPortfolios.push(constants.portfolioGroupType.passivo.contasBancarias.Id);

        let responsePortfolios = await loadAllPortfolioInternal(null, groupsPortfolios, true);
        validateLogin(responsePortfolios, navigation);
        setPortfolios(responsePortfolios?.data ?? []);
    }

    const loadDataSreen = async () => {
        setIsLoadingTransaction(true);
        try {
            const data = await loadTransactionByInternalId(paramTransactionInternalId);
            if (!data) {
                Alert.alert("Atenção!", "A transação não foi encontrada.");
                navigation.goBack();
                return;
            }

            setTransaction(data);
            setTransactionId(data.Id);
            setTransactionInternalId(data.InternalId);
            setTypeSelected(data.Operation.Type ?? 0);
            setValueValue(data.Value);
            setOperation(data.Operation);
            setValueDescription(data.Operation.Name);
            setValueDate(Moment(data.DataCriacao).local().format('DD/MM/YYYY'));
            setValueTime(Moment(data.DataCriacao).local().format('HH:mm:ss'));
            setValueNote(data.Observation);
            setValueConsolidated(data.Consolidated);
            setValueTimes(data.TotalInstallments);
            setIsRecurrent(data.Operation.Recurrent);
            setIsPaindInstallments((data.TotalInstallments > 1))
            setInstallment(data.Installment);
            setValueCategory(data.Operation.Category.Id);
            setValuePortfolio(data.Portfolio.Id);
            if (data.DestinationPortfolio)
                setValueDestPortfolio(data.DestinationPortfolio.Id);
            if (data.Impacts)
                setIncidences(data.Impacts);
        } catch {
            Alert.alert("Atenção!", "Não foi possível carregar a transação.");
            navigation.goBack();
        } finally {
            setIsLoadingTransaction(false);
        }
    };

    const clearOperation = () => {
        setOperation(baseOperation);
        setValueDescription("");
    };

    const setOperationDefault = () => {
        setValueDescription('Transferência Entre Contas');
        var categoryTranference = categories.find(x => x.Name == 'Transferência Contas');
        if (categoryTranference !== undefined) {
            setValueCategory(categoryTranference.Id);
        }
    };

    const validateRequiredFields = () => {

        if (!Number.isFinite(valueValue) || valueValue <= 0) {
            Alert.alert("Atenção!", "Informe um valor maior que zero.");
            return false;
        }

        if (typeSelected !== TypesTransaction.Transference) {
            if (valueDescription === "") {
                Alert.alert("Atenção!", "A descrição deve ser informada.");
                return false;
            }

            if (valueCategory === 0) {
                Alert.alert("Atenção!", "A categoria deve ser selecionada.");
                return false;
            }
        }

        if (valuePortfolio === 0) {
            Alert.alert("Atenção!", "A conta deve ser selecionada.");
            return false;
        }

        if (!portfolios.some(item => item.Id === valuePortfolio)) {
            Alert.alert("Atenção!", "A conta selecionada não foi encontrada.");
            return false;
        }

        if (valueDestPortfolio == 0 && typeSelected === TypesTransaction.Transference) {
            Alert.alert("Atenção!", "A conta de destino deve ser selecionada.");
            return false;
        }

        if (typeSelected === TypesTransaction.Transference &&
            !portfolios.some(item => item.Id === valueDestPortfolio)) {
            Alert.alert("Atenção!", "A conta de destino selecionada não foi encontrada.");
            return false;
        }

        if (isPaindInstallments && valueTimes == 0) {
            Alert.alert("Atenção!", "A quantidade de vezes deve ser informada.");
            return false;
        }

        return true;
    }

    const handleDateTimeClick = (showDate: boolean, mode: 'date' | 'time') => {
        setShowDate(showDate);
        setMode(mode);
    };

    const onChangeDate = (event: DateTimePickerEvent, date?: Date) => {
        setShowDate(false);

        const currentDate = date;

        if (mode === 'date') {
            setValueDate(Moment(currentDate).local().format('DD/MM/YYYY'));
        } else {
            setValueTime(Moment(currentDate).local().format('HH:mm:ss'));
        }
    };

    const generateIncidences = () => ensureTransactionImpacts(
        incidences,
        valueValue,
        typeSelected,
        portfolios.find(item => item.Id === valuePortfolio),
        portfolios.find(item => item.Id === valueDestPortfolio),
        transaction?.Portfolio,
        transaction?.DestinationPortfolio
    );

    const getTextValueStyle = () => {
        return [transactionCreateStyle.inputValue, (typeSelected == TypesTransaction.Revenue ?
            transactionCreateStyle.inputValueRevenue :
            (typeSelected == TypesTransaction.Transference ?
                transactionCreateStyle.inputValueTransfer :
                transactionCreateStyle.inputValueExpense))]
    };

    const typeSelectedIsTransference = () => {
        return typeSelected == TypesTransaction.Transference;
    };

    const handleBackClick = () => {
        navigation.goBack();
    };

    const handleTrashClick = async () => {
        await CustomAlert("Atenção!",
            "Esta transação será excluída. Deseja continuar?",
            async () => {
                if (!transaction)
                    return;

                let response = await excludeTransaction(transaction);
                validateLogin(response, navigation);
                validateSuccess(response, navigation, "TransactionHome");
            });
    };

    const getButtonsSelectedBar = (): ButtonsSelectedProps[] => {
        let buttonsSelectedBar: ButtonsSelectedProps[] = [];

        [
            constants.operationType.revenue,
            constants.operationType.expense,
            constants.operationType.transfer
        ].map(type => {
            buttonsSelectedBar.push({text: type.Name, value: type.Id});
        });

        return buttonsSelectedBar;
    }

    const handleOperationsClick = () => {
        setShowModal(true);
    };

    const handleItemOperationClick = (item: I.Operation) => {
        setOperation(item);
        setValueDescription(item.Name);
        setValueCategory(item.Category.Id);
        setIsRecurrent(item.Recurrent);
    };

    const handleIncidenceClick = () => {
        if (!validateRequiredFields())
            return;

        let operationDTO = {} as I.Operation;
        operationDTO.InternalId = operation.InternalId;
        operationDTO.Name = valueDescription;
        operationDTO.Type = typeSelected;

        let transactionData = {} as I.Transaction;
        transactionData.Operation = operationDTO;
        transactionData.DataCriacao = toLocalDate(`${valueDate} ${valueTime}`);
        transactionData.Value = valueValue;
        transactionData.Portfolio = portfolios.find(x => x.Id === valuePortfolio);
        transactionData.Impacts = generateIncidences();
        setIncidences(transactionData.Impacts);

        navigation.navigate("TransactionIncidence", {
            isEditing: true,
            data: transactionData,
            sourceScreen: 'TransactionCreate'
        });
    }

    const handlePaindInstallmentSelect = (value: boolean) => {
        if (!value)
            setValueTimes(1);

        setIsPaindInstallments(value);
    }

    const handleCopyClick = () => {
        setIsEditing(false);
        setTransactionId(0);
        setTransactionInternalId(0);

        const currentDate = new Date();
        setValueDate(Moment(currentDate).local().format('DD/MM/YYYY'));
        setValueTime(Moment(currentDate).local().format('HH:mm:ss'));
        
        Alert.alert("Atenção!", "Você gerou uma cópia da transação.");
    }

    const handleSaveClick = async () => {

        if (!validateRequiredFields()) return;

        setLoading(true);

        if (isEditing && !transaction) {
            setLoading(false);
            Alert.alert("Atenção!", "A transação ainda não foi carregada.");
            return;
        }

        const data = transaction ?? {} as I.Transaction;

        let operationDTO = {} as I.Operation;
        if (operation.Id !== undefined) {
            operationDTO.Id = operation.Id;
            operationDTO.InternalId = operation.InternalId;
        }

        operationDTO.Name = valueDescription;
        operationDTO.Type = typeSelected;
        operationDTO.Category = categories.find(x => x.Id === valueCategory) ?? {} as I.Category;
        operationDTO.Recurrent = isRecurrent ?? false;
        operationDTO.Salary = false;
        operationDTO.Status = 1;
        
        let transactionDTO = {} as I.Transaction;
        transactionDTO.Id = transactionId;
        transactionDTO.InternalId = transactionInternalId;
        transactionDTO.Value = valueValue;
        transactionDTO.Observation = valueNote;
        transactionDTO.Consolidated = valueConsolidated;
        transactionDTO.Installment = installment ?? 1;
        transactionDTO.TotalInstallments = valueTimes;
        transactionDTO.DataCriacao = toLocalDate(`${valueDate} ${valueTime}`);
        transactionDTO.DataAlteracao = getDate();
        transactionDTO.Portfolio = portfolios.find(x => x.Id === valuePortfolio) ?? {} as I.Portfolio;
        transactionDTO.DestinationPortfolio = (valueDestPortfolio > 0) ? portfolios.find(x => x.Id === valueDestPortfolio) ?? null : null;
        transactionDTO.Operation = operationDTO;
        transactionDTO.ParentTransaction = null;
        const transactionImpacts = generateIncidences();
        setIncidences(transactionImpacts);
        transactionDTO.Impacts = transactionImpacts;

        let response: I.Response = {} as I.Response;
        if (isEditing)
            response = await alterTransaction(data, transactionDTO);
        else
            response = await createTransaction(transactionDTO);

        setLoading(false);

        validateLogin(response, navigation);
        if (response.success) {
            Toast.show({
                type: 'success',
                text1: isEditing
                    ? 'Transação atualizada com sucesso.'
                    : 'Transação cadastrada com sucesso.'
            });
        }

        if (route.params?.sourceScreen === "Home")
            validateSuccess(response, navigation, 'HomeHome');
        else
            validateSuccess(response, navigation, 'TransactionHome');
    };

    return (
        <PageRegister
            onTrashClick={handleTrashClick}
            onBackClick={handleBackClick}
            onSaveClick={handleSaveClick}
            helpType={"transaction_register"}
            isEditing={isEditing}
            isLoading={loading || isLoadingLists || isLoadingTransaction}>
            {isLoadingLists || isLoadingTransaction ? (
                <View style={transactionCreateStyle.loading}>
                    <ActivityIndicator size="large" color={theme.colors.primaryBaseColor}/>
                </View>
            ) : (
                <>
                    <View style={transactionCreateStyle.areaButtonType}>
                        <ButtonSelectBar
                            buttons={getButtonsSelectedBar()}
                            valueSelected={typeSelected}
                            handleValueSelected={setTypeSelected}
                            disabled={isEditing}
                        />
                    </View>
                    <View style={styleCadastro.areaFields}>
                        <View style={transactionCreateStyle.areaValue}>
                            <CurrencyInput
                                ref={stepInput}
                                style={getTextValueStyle()}
                                value={valueValue}
                                onChangeValue={(value: number) => setValueValue(value)}
                                prefix="R$"
                                delimiter="."
                                separator=","
                                precision={2}
                                autoFocus={!isEditing}
                                keyboardType="numeric"
                            />
                        </View>
                        <View>
                            <TouchableOpacity
                                style={transactionCreateStyle.areaCalculator}
                                onPress={() => setShowCalculator(true)}>
                                <CalculatorIcon width="35" height="35" fill={theme.colors.quintenaryIcon}/>
                            </TouchableOpacity>
                        </View>
                        <Box title="Informações" icon="info" style={transactionCreateStyle.areaBox}>
                            {!typeSelectedIsTransference() &&
                                <TextInput
                                    text={"Descrição"}
                                    isMoveText={false}
                                    value={valueDescription}
                                    setValue={setValueDescription}
                                    icon={<HistoryIcon width={30} fill={theme.colors.quintenaryIcon}/>}
                                    onPressIcon={handleOperationsClick}
                                    containerStyle={transactionCreateStyle.informationField}
                                />
                            }
                            <View style={transactionCreateStyle.areaDateTime}>
                                <TextInput
                                    text={"Data"}
                                    isMoveText={false}
                                    value={valueDate}
                                    setValue={setValueDate}
                                    icon={<TodayIcon width={30} fill={theme.colors.quintenaryIcon}/>}
                                    onPressIcon={() => handleDateTimeClick(true, 'date')}
                                    width={"49%"}
                                    containerStyle={transactionCreateStyle.informationField}
                                />
                                <TextInput
                                    text={"Hora"}
                                    isMoveText={false}
                                    value={valueTime}
                                    setValue={setValueTime}
                                    icon={<ClockIcon width={30} fill={theme.colors.quintenaryIcon}/>}
                                    onPressIcon={() => handleDateTimeClick(true, 'time')}
                                    width={"49%"}
                                    containerStyle={transactionCreateStyle.informationField}
                                />
                                {showDate && <DateTimePicker
                                    testID="dateTimePicker"
                                    value={new Date(Number(valueDate.split('/')[2]), Number(valueDate.split('/')[1]) - 1, Number(valueDate.split('/')[0]), Number(valueTime.split(':')[0]), Number(valueTime.split(':')[1]), Number(valueTime.split(':')[2]))}
                                    mode={mode}
                                    is24Hour={true}
                                    display="default"
                                    onChange={onChangeDate}
                                />}
                            </View>
                            {!typeSelectedIsTransference() &&
                                <Select
                                    label={"Categoria"}
                                    value={valueCategory}
                                    setValue={setValueCategory}
                                    data={categories}
                                    parentScreen={stack}
                                    registerScreen={"CategoryCreate"}
                                    navigation={navigation}
                                    sourceScreen={route.name}
                                    reference={constants.operations.category}
                                    containerStyle={transactionCreateStyle.informationCategoryField}
                                />
                            }
                            <Select
                                label={"Conta" + ((typeSelected === TypesTransaction.Transference) ? " Origem" : "")}
                                value={valuePortfolio}
                                setValue={setValuePortfolio}
                                data={portfolios}
                                parentScreen={stack}
                                registerScreen={"AccountCreate"}
                                navigation={navigation}
                                sourceScreen={route.name}
                                reference={constants.operations.portfolio}
                                containerStyle={transactionCreateStyle.informationSelectField}
                            />
                            {typeSelectedIsTransference() &&
                                <Select
                                    label={"Conta Destino"}
                                    value={valueDestPortfolio}
                                    setValue={setValueDestPortfolio}
                                    data={portfolios}
                                    parentScreen={stack}
                                    registerScreen={"AccountCreate"}
                                    navigation={navigation}
                                    sourceScreen={route.name}
                                    reference={constants.operations.destinationPortfolio}
                                    containerStyle={transactionCreateStyle.informationSelectField}
                                />
                            }
                            <TextInput
                                text={"Observação"}
                                isMoveText={false}
                                value={valueNote}
                                setValue={setValueNote}
                                containerStyle={transactionCreateStyle.informationNoteField}
                            />
                            {!typeSelectedIsTransference() &&
                                user.Role === constants.userRoleAdmin &&
                                <View style={transactionCreateStyle.informationAction}>
                                    <AuxiliaryButton
                                        text="Alterar Incidências"
                                        onPress={handleIncidenceClick}
                                        icon="edit"
                                        iconColor={theme.colors.quaternaryIcon}
                                        type="secondary"
                                        disabled={valueValue === 0 || valuePortfolio === 0}
                                    />
                                </View>
                            }
                        </Box>
                        {!typeSelectedIsTransference() &&
                            <>
                                <Box title="Repetições" icon="exchange" style={transactionCreateStyle.areaBox}>
                                    <View style={transactionCreateStyle.areaChecks}>
                                        <CheckBox
                                            value={isRecurrent}
                                            onValueChange={setIsRecurrent}
                                            label="Recorrente"
                                            disabled={operation.Id !== undefined}
                                        />
                                    </View>
                                    <View>
                                        <View style={transactionCreateStyle.areaChecks}>
                                            <CheckBox
                                                value={isPaindInstallments}
                                                onValueChange={handlePaindInstallmentSelect}
                                                label="Parcelado"
                                                disabled={isEditing || isRecurrent}
                                            />
                                        </View>
                                        {isPaindInstallments &&
                                            <View style={transactionCreateStyle.areaTimes}>
                                                <TextInput
                                                    text={"Vezes"}
                                                    isMoveText={false}
                                                    value={valueTimes?.toString() ?? ""}
                                                    setValue={value => setValueTimes(Number(value))}
                                                    width={"50%"}
                                                    editable={!isEditing}
                                                    //messageText={(valueTimes != 0) ? `Total: R$ ${(valueValue * valueTimes).toFixed(2)}` : ""}
                                                />
                                                <Text style={transactionCreateStyle.textTotal}>
                                                    {(valueTimes != 0) ? `Total: \nR$ ${(valueValue * valueTimes).toFixed(2)}` : ""}
                                                </Text>
                                            </View>
                                        }
                                    </View>
                                </Box>
                                <View style={transactionCreateStyle.areaChecks}>
                                    <CheckBox
                                        value={valueConsolidated}
                                        onValueChange={setValueConsolidated}
                                        label={(typeSelected == 1) ? "Recebido" : (typeSelected == 2) ? "Pago" : ""}
                                    />
                                </View>
                            </>
                        }
                    </View>
                    {isEditing &&
                        <View style={transactionCreateStyle.areaMoreActions}>
                            <AuxiliaryButton
                                text="Copiar Transação"
                                onPress={handleCopyClick}
                                icon="copy"
                                iconColor={theme.colors.quaternaryIcon}
                                type="secondary"
                            />
                        </View>
                    }
                    <OperationModal
                        show={showModal}
                        setShow={setShowModal}
                        setOperation={handleItemOperationClick}
                        typeOperation={typeSelected}
                    />
                    <Calculator
                        value={valueValue}
                        setValue={setValueValue}
                        show={showCalculator}
                        setShow={setShowCalculator}/>
                </>
            )}
        </PageRegister>
    )
}

export default TransactionCreate;