import React from "react";
import {Text, View} from "react-native";
import DoneIcon from "../../../assets/done.svg";

import {constants} from "../../../constants";
import * as I from "../../../interfaces/interfaces";
import { useTheme } from '../../../contexts/ThemeContext';
import { getCardStyle } from "../../../styles/styles.card";
import SwipeItem from "../../../components/SwipeItem";

interface AccountItemProps {
    data: I.Portfolio,
    onPress: any,
    onSwipeLeft?: any,
    onSwipeRight?: any
}

const AccountItem = (props: AccountItemProps) => {
    const { theme } = useTheme();
    const cardStyle = getCardStyle(theme);

    return (
        <SwipeItem
            onPress={() => props.onPress(props.data)}
            onSwipeLeft={props.onSwipeLeft ? () => props.onSwipeLeft(props.data) : undefined}
            onSwipeRight={props.onSwipeRight ? () => props.onSwipeRight(props.data) : undefined}
        >
            <View style={cardStyle.rowHeader}>
                <Text style={cardStyle.textHeader}>{props.data.ParentPortfolio?.Name}</Text>
            </View>
            <View style={cardStyle.rowInfo}>
                <Text style={cardStyle.textName}>{props.data.Name}</Text>
                <Text style={cardStyle.textName}>R$ {props.data.BalanceTotals?.Value ? props.data.BalanceTotals?.Value?.toFixed(2) : '0.00'}</Text>
            </View>
            <View style={cardStyle.rowFooter}>
                <Text style={cardStyle.textFooter} >
                    {props.data.Category.Name}
                </Text>
                <DoneIcon width="20" height="20" fill={(props.data.Status === constants.status.active.Id) ? theme.colors.tertiaryIcon : theme.colors.secondaryIcon}/>
            </View>
        </SwipeItem>
    );
}

export default AccountItem;