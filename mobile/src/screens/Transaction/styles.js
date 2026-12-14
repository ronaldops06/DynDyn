import { StyleSheet } from "react-native";

export const getTransactionStyle = (theme) => StyleSheet.create({
    viewSelectDate: {
        flexDirection: "row",
        marginTop: 10
    },
    buttonPrev: {
        flex: 1,
        justifyContent: "flex-end",
        alignItems: "flex-end"
    },
    buttonPlus: {
        width: 50,
        height: 50,
        borderRadius: 100,
        position: "absolute",
        bottom: 15,
        right: 15,
        borderWidth: 2,
        borderColor: theme.colors.primaryBaseColor,
        backgroundColor: theme.colors.secondaryBaseColor + "21",
        alignItems: "center",
        justifyContent: "center",
    },
    viewDateTitle: {
        width: 160,
        justifyContent: "center",
        alignItems: "center"
    },
    textHelp: {
        textAlign: "justify",
        marginTop: 5,
        marginLeft: 20,
        marginRight: 20,
        color: theme.colors.secondaryTextColor,
        fontSize: 20,
        fontFamily: "Open Sans"
    },
    textDateTitle: {
        color: theme.colors.tertiaryTextColor,
        fontSize: 17,
        fontWeight: "bold",
        textDecorationLine: "underline"
    },
    buttonNext: {
        flex: 1,
        alignItems: "flex-start"
    },
    viewTotais: {
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between",
        height: 60,
        marginTop: -30,
        marginLeft: 12,
        marginRight: 25
    },
    cardTotais: {
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        width: 120,
        backgroundColor: theme.colors.secondaryBaseColor ,
        borderRadius: 15,
        paddingTop: 10
    },
    textLabelTotais: {
        fontSize: 13,
        fontFamily: "Open Sans"
    },
    textTotais: {
        fontSize: 16,
        fontFamily: "Open Sans",
        fontWeight: "bold"
    },
    textPersentTotais: {
        fontSize: 13,
        fontFamily: "Open Sans"
    },
    textLabelReceita: {
        color: theme.colors.primaryMonetaryColor,
    },
    textReceita: {
        color: theme.colors.primaryMonetaryColor
    },
    textLabelDespesa: {
        color: theme.colors.secondaryMonetaryColor,
    },
    textDespesa: {
        color: theme.colors.secondaryMonetaryColor
    },
    textLabelSaldo: {
        color: theme.colors.tertiaryMonetaryColor,
    },
    textSaldo: {
        color: theme.colors.tertiaryMonetaryColor
    },
    viewList: {
        flex: 1,
        marginTop: 5,
        marginBottom: 5,
    },
    scroll: {
        flex: 1,
        marginTop: 5
    }
});