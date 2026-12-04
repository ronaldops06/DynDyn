import React from "react";
import {Text, View} from "react-native";
import DoneIcon from "../../../assets/done.svg";
import PaymentIcon from "../../../assets/payments.svg";
import CurrencyExchangeIcon from "../../../assets/currency_exchange.svg";

import * as I from "../../../interfaces/interfaces";
import {constants} from "../../../constants";

import { useTheme } from '../../../contexts/ThemeContext';
import {getCardStyle} from "../../../styles/styles.card"
import SwipeItem from "../../../components/SwipeItem";

interface OperationItemProps {
    data: I.Operation,
    onPress: any,
    onSwipeLeft?: any,
    onSwipeRight?: any
}

const OperationItem = (props: OperationItemProps) => {
    const { theme } = useTheme();
    const cardStyle = getCardStyle(theme);

    return (
        <SwipeItem
            onPress={() => props.onPress(props.data)}
            onSwipeLeft={props.onSwipeLeft ? () => props.onSwipeLeft(props.data) : undefined}
            onSwipeRight={props.onSwipeRight ? () => props.onSwipeRight(props.data) : undefined}
        >
            <View style={cardStyle.rowInfo}>
                <Text style={cardStyle.textName}>{props.data.Name}</Text>
            </View>
            <View style={cardStyle.rowFooter}>
                <Text style={cardStyle.textFooter}>
                    {props.data.Category.Name}
                </Text>
                <View style={cardStyle.boxEnd}>
                    <CurrencyExchangeIcon style={{opacity: props.data.Recurrent ? 1 : 0}} width="20" height="20" fill={theme.colors.tertiaryIcon}/>
                    <PaymentIcon style={{opacity: props.data.Salary ? 1 : 0}} width="20" height="20" fill={theme.colors.tertiaryIcon}/>
                    <DoneIcon style={{opacity: 1}} width="20" height="20"
                              fill={(props.data.Status === constants.status.active.Id) ? theme.colors.tertiaryIcon : theme.colors.secondaryIcon}/>
                </View>
            </View>
        </SwipeItem>
    );
}

export default OperationItem;