import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Alert, Modal, ScrollView, Text, TouchableOpacity, View} from 'react-native';
import Moment from 'moment/moment';
import ExpandIcon from '../../../../../assets/expand.svg';

import {useTheme} from '../../../../../contexts/ThemeContext';
import {loadTransactionsByOperationInternalId} from '../../../../../controller/transaction.controller';
import {Transaction} from '../../../../../interfaces/interfaces';
import {getStyle} from '../../../../../styles/styles';
import {getOtherTransactionsModalStyle} from './styles';

interface OtherTransactionsModalParams {
    show: boolean;
    setShow: (show: boolean) => void;
    operationInternalId?: number;
    currentTransactionInternalId?: number;
    onSelect: (transaction: Transaction) => void;
}

const OtherTransactionsModal = (props: OtherTransactionsModalParams) => {
    const {theme} = useTheme();
    const style = getStyle(theme);
    const modalStyle = getOtherTransactionsModalStyle(theme);
    const [loading, setLoading] = useState(false);
    const [transactions, setTransactions] = useState<Transaction[]>([]);

    useEffect(() => {
        if (!props.show || !props.operationInternalId) {
            return;
        }

        let isActive = true;
        const loadTransactions = async () => {
            setTransactions([]);
            setLoading(true);
            try {
                const result = await loadTransactionsByOperationInternalId(props.operationInternalId);
                if (isActive) {
                    setTransactions(result.filter(
                        transaction => transaction.InternalId !== props.currentTransactionInternalId
                    ));
                }
            } catch (error) {
                console.error('Error loading transactions for operation:', error);
                if (isActive) {
                    Alert.alert('Erro', 'Não foi possível carregar as transações desta operação.');
                }
            } finally {
                if (isActive) {
                    setLoading(false);
                }
            }
        };

        void loadTransactions();
        return () => {
            isActive = false;
        };
    }, [props.show, props.operationInternalId, props.currentTransactionInternalId]);

    const handleCloseClick = () => {
        setTransactions([]);
        props.setShow(false);
    };

    const handleItemClick = (transaction: Transaction) => {
        setTransactions([]);
        props.onSelect(transaction);
    };

    return (
        <Modal transparent visible={props.show} animationType="slide">
            <View style={style.areaModal}>
                <TouchableOpacity
                    style={style.buttonCloseModal}
                    onPress={handleCloseClick}
                >
                    <ExpandIcon width="40" height="40" fill={theme.colors.primaryIcon}/>
                </TouchableOpacity>
                <View style={style.areaContentModal}>
                    <ScrollView>
                        {loading && (
                            <ActivityIndicator
                                style={style.loadingIcon}
                                size="large"
                                color={theme.colors.primaryBaseColor}
                            />
                        )}
                        {!loading && transactions.length === 0 && (
                            <Text style={modalStyle.emptyMessage}>
                                Nenhuma outra transação encontrada.
                            </Text>
                        )}
                        {transactions.map(transaction => (
                            <TouchableOpacity
                                key={transaction.InternalId}
                                onPress={() => handleItemClick(transaction)}
                                style={modalStyle.transactionItem}
                            >
                                <View style={modalStyle.rowHeader}>
                                    <Text style={modalStyle.operationName}>
                                        {transaction.Operation.Name}
                                    </Text>
                                    <Text style={modalStyle.transactionValue}>
                                        R$ {transaction.Value.toFixed(2)}
                                    </Text>
                                </View>
                                <View style={modalStyle.rowInfo}>
                                    <Text style={modalStyle.transactionCategory}>
                                        {transaction.Operation.Category?.Name ?? ''}
                                    </Text>
                                </View>
                                <View style={modalStyle.rowInfo}>
                                    <Text style={modalStyle.transactionDate}>
                                        {Moment(transaction.DataCriacao).format('DD/MM/YYYY  HH:mm:ss')}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
};

export default OtherTransactionsModal;
