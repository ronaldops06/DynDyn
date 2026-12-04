import React, {ReactNode, useState} from "react";
import {Text, TouchableOpacity, View} from "react-native";
import {
    VictoryAxis,
    VictoryBar,
    VictoryChart,
    VictoryGroup,
    VictoryTheme,
    VictoryTooltip
} from "victory-native";
import CenterModal from "../../../components/Modal/CenterModal";
import MoreIcon from "../../../assets/more.svg";

import * as I from "../../../interfaces/interfaces";

import {useTheme} from "../../../contexts/ThemeContext";
import {getStyle} from "../../../styles/styles";
import {getDashboardStyle} from "../styles";

interface WidgetMonthlyTransactionsProps {
    description: string;
    data: I.DashboardMonthlyTransaction[];
    renderFilters?: ReactNode;
    onCloseFilters?: () => void;
}

const formatMonth = (value: string | number) => {
    const [year, month] = String(value).split("-");
    return `${month}/${year.slice(-2)}`;
};

const formatCurrency = (value: number) =>
    `R$ ${value.toFixed(2).replace(".", ",")}`;

const WidgetMonthlyTransactions = (props: WidgetMonthlyTransactionsProps) => {
    const {theme} = useTheme();
    const style = getStyle(theme);
    const dashboardStyle = getDashboardStyle(theme);
    const [showModalFilter, setShowModalFilter] = useState(false);

    const data = props.data.map(item => ({
        ...item,
        Revenue: Number.isFinite(Number(item.Revenue)) ? Number(item.Revenue) : 0,
        Expense: Number.isFinite(Number(item.Expense)) ? Number(item.Expense) : 0
    }));

    const handleCloseModal = () => {
        props.onCloseFilters?.();
        setShowModalFilter(false);
    };

    return (
        <View style={dashboardStyle.widgetArea}>
            <View style={dashboardStyle.widgetHeader}>
                <Text style={style.textPrimary18}>{props.description}</Text>
                <TouchableOpacity
                    style={dashboardStyle.widgetHeaderMore}
                    onPress={() => setShowModalFilter(true)}
                >
                    <MoreIcon width="25" height="25" fill={theme.colors.primaryIcon}/>
                </TouchableOpacity>
            </View>
            <VictoryChart
                theme={VictoryTheme.material}
                domainPadding={{x: 20}}
                padding={{top: 35, bottom: 65, left: 60, right: 25}}
                style={{
                    background: {
                        fill: theme.colors.secondaryBaseColor
                    }
                }}
            >
                <VictoryAxis
                    tickValues={data.map(item => item.Label)}
                    tickFormat={formatMonth}
                    style={{
                        tickLabels: {
                            fontSize: 10,
                            angle: -45,
                            fill: theme.colors.primaryTextColor,
                            textAnchor: "end",
                            verticalAnchor: "middle"
                        }
                    }}
                />
                <VictoryAxis
                    dependentAxis
                    tickFormat={value => `R$ ${Number(value).toFixed(0)}`}
                    style={{
                        tickLabels: {
                            fontSize: 10,
                            fill: theme.colors.primaryTextColor
                        }
                    }}
                />
                <VictoryGroup offset={12}>
                    <VictoryBar
                        data={data}
                        x="Label"
                        y="Revenue"
                        barWidth={8}
                        labels={({datum}) => formatCurrency(datum.Revenue)}
                        labelComponent={<VictoryTooltip/>}
                        style={{
                            data: {fill: theme.colors.tertiaryMonetaryColor},
                            labels: {
                                fill: theme.colors.primaryTextColor,
                                fontSize: 9
                            }
                        }}
                    />
                    <VictoryBar
                        data={data}
                        x="Label"
                        y="Expense"
                        barWidth={8}
                        labels={({datum}) => formatCurrency(datum.Expense)}
                        labelComponent={<VictoryTooltip/>}
                        style={{
                            data: {fill: theme.colors.secondaryMonetaryColor},
                            labels: {
                                fill: theme.colors.primaryTextColor,
                                fontSize: 9
                            }
                        }}
                    />
                </VictoryGroup>
            </VictoryChart>
            <View style={{flexDirection: "row", justifyContent: "center"}}>
                <View style={{flexDirection: "row", alignItems: "center", marginHorizontal: 10}}>
                    <View style={{
                        width: 10,
                        height: 10,
                        marginRight: 5,
                        backgroundColor: theme.colors.tertiaryMonetaryColor
                    }}/>
                    <Text style={{color: theme.colors.primaryTextColor, fontSize: 12}}>Receitas</Text>
                </View>
                <View style={{flexDirection: "row", alignItems: "center", marginHorizontal: 10}}>
                    <View style={{
                        width: 10,
                        height: 10,
                        marginRight: 5,
                        backgroundColor: theme.colors.secondaryMonetaryColor
                    }}/>
                    <Text style={{color: theme.colors.primaryTextColor, fontSize: 12}}>Despesas</Text>
                </View>
            </View>
            <CenterModal
                show={showModalFilter}
                setShow={handleCloseModal}
                textButtonOk="Aplicar"
                onPressOk={handleCloseModal}
            >
                {props.renderFilters}
            </CenterModal>
        </View>
    );
};

export default WidgetMonthlyTransactions;
