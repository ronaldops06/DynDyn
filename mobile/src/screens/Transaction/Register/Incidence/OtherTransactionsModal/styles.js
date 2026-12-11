import {StyleSheet} from 'react-native';

export const getOtherTransactionsModalStyle = (theme) => StyleSheet.create({
    emptyMessage: {
        color: theme.colors.primaryTextColor
    },
    transactionItem: {
        flexDirection: 'column',
        backgroundColor: theme.colors.secondaryBaseColor,
        borderColor: theme.colors.primaryBorderColor,
        borderWidth: 1,
        borderRadius: 8,
        marginBottom: 5,
        padding: 10,
        paddingLeft: 15,
        minHeight: 50
    },
    rowHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between'
    },
    rowInfo: {
        flexDirection: 'row',
        justifyContent: 'space-between'
    },
    operationName: {
        color: theme.colors.primaryTextColor,
        flex: 1,
        fontSize: 15,
        fontFamily: 'Open Sans'
    },
    transactionValue: {
        color: theme.colors.primaryTextColor,
        fontSize: 15,
        fontFamily: 'Open Sans'
    },
    transactionCategory: {
        color: theme.colors.secondaryTextColor,
        fontSize: 13,
        fontFamily: 'Open Sans'
    },
    transactionDate: {
        color: theme.colors.secondaryTextColor,
        fontSize: 13,
        fontFamily: 'Open Sans'
    }
});
