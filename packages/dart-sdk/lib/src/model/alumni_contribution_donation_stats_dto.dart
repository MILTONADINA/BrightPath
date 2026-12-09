//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_contribution_currency_total_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_contribution_donation_stats_dto.g.dart';

/// AlumniContributionDonationStatsDto
///
/// Properties:
/// * [source_]
/// * [totalDonations] - Settled, same-currency, reconciled finance records
/// * [totalAmount] - Exact total when exactly one currency was proved ('0.00' when none); null when more than one currency or when the scope is incomplete
/// * [currency] - Currency of totalAmount; null unless exactly one currency
/// * [mixedCurrency] - More than one currency was proved
/// * [amountsByCurrency]
/// * [unprovedCount] - Claims that add nothing: unreconciled, ledger-corrected and legacy unverified
/// * [unreconciledCount] - Finance records whose settlement or references do not resolve or do not match the currency
/// * [ledgerCorrectedCount] - Finance records the ledger reports as reversed or refunded
/// * [legacyUnverifiedCount] - Legacy typed-amount records (LEGACY_UNVERIFIED)
/// * [complete] - False when the scope exceeds the bounded scan; no total is shown then
@BuiltValue()
abstract class AlumniContributionDonationStatsDto
    implements
        Built<
          AlumniContributionDonationStatsDto,
          AlumniContributionDonationStatsDtoBuilder
        > {
  @BuiltValueField(wireName: r'source')
  AlumniContributionDonationStatsDtoSource_Enum get source_;
  // enum source_Enum {  finance_ledger,  };

  /// Settled, same-currency, reconciled finance records
  @BuiltValueField(wireName: r'totalDonations')
  num get totalDonations;

  /// Exact total when exactly one currency was proved ('0.00' when none); null when more than one currency or when the scope is incomplete
  @BuiltValueField(wireName: r'totalAmount')
  String? get totalAmount;

  /// Currency of totalAmount; null unless exactly one currency
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// More than one currency was proved
  @BuiltValueField(wireName: r'mixedCurrency')
  bool get mixedCurrency;

  @BuiltValueField(wireName: r'amountsByCurrency')
  BuiltList<AlumniContributionCurrencyTotalDto> get amountsByCurrency;

  /// Claims that add nothing: unreconciled, ledger-corrected and legacy unverified
  @BuiltValueField(wireName: r'unprovedCount')
  num get unprovedCount;

  /// Finance records whose settlement or references do not resolve or do not match the currency
  @BuiltValueField(wireName: r'unreconciledCount')
  num get unreconciledCount;

  /// Finance records the ledger reports as reversed or refunded
  @BuiltValueField(wireName: r'ledgerCorrectedCount')
  num get ledgerCorrectedCount;

  /// Legacy typed-amount records (LEGACY_UNVERIFIED)
  @BuiltValueField(wireName: r'legacyUnverifiedCount')
  num get legacyUnverifiedCount;

  /// False when the scope exceeds the bounded scan; no total is shown then
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  AlumniContributionDonationStatsDto._();

  factory AlumniContributionDonationStatsDto([
    void updates(AlumniContributionDonationStatsDtoBuilder b),
  ]) = _$AlumniContributionDonationStatsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniContributionDonationStatsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniContributionDonationStatsDto> get serializer =>
      _$AlumniContributionDonationStatsDtoSerializer();
}

class _$AlumniContributionDonationStatsDtoSerializer
    implements PrimitiveSerializer<AlumniContributionDonationStatsDto> {
  @override
  final Iterable<Type> types = const [
    AlumniContributionDonationStatsDto,
    _$AlumniContributionDonationStatsDto,
  ];

  @override
  final String wireName = r'AlumniContributionDonationStatsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniContributionDonationStatsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(
        AlumniContributionDonationStatsDtoSource_Enum,
      ),
    );
    yield r'totalDonations';
    yield serializers.serialize(
      object.totalDonations,
      specifiedType: const FullType(num),
    );
    yield r'totalAmount';
    yield object.totalAmount == null
        ? null
        : serializers.serialize(
            object.totalAmount,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'mixedCurrency';
    yield serializers.serialize(
      object.mixedCurrency,
      specifiedType: const FullType(bool),
    );
    yield r'amountsByCurrency';
    yield serializers.serialize(
      object.amountsByCurrency,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniContributionCurrencyTotalDto),
      ]),
    );
    yield r'unprovedCount';
    yield serializers.serialize(
      object.unprovedCount,
      specifiedType: const FullType(num),
    );
    yield r'unreconciledCount';
    yield serializers.serialize(
      object.unreconciledCount,
      specifiedType: const FullType(num),
    );
    yield r'ledgerCorrectedCount';
    yield serializers.serialize(
      object.ledgerCorrectedCount,
      specifiedType: const FullType(num),
    );
    yield r'legacyUnverifiedCount';
    yield serializers.serialize(
      object.legacyUnverifiedCount,
      specifiedType: const FullType(num),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniContributionDonationStatsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniContributionDonationStatsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniContributionDonationStatsDtoSource_Enum,
                    ),
                  )
                  as AlumniContributionDonationStatsDtoSource_Enum;
          result.source_ = valueDes;
          break;
        case r'totalDonations':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalDonations = valueDes;
          break;
        case r'totalAmount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.totalAmount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'mixedCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.mixedCurrency = valueDes;
          break;
        case r'amountsByCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AlumniContributionCurrencyTotalDto),
                    ]),
                  )
                  as BuiltList<AlumniContributionCurrencyTotalDto>;
          result.amountsByCurrency.replace(valueDes);
          break;
        case r'unprovedCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.unprovedCount = valueDes;
          break;
        case r'unreconciledCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.unreconciledCount = valueDes;
          break;
        case r'ledgerCorrectedCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ledgerCorrectedCount = valueDes;
          break;
        case r'legacyUnverifiedCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.legacyUnverifiedCount = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniContributionDonationStatsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniContributionDonationStatsDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class AlumniContributionDonationStatsDtoSource_Enum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'finance_ledger')
  static const AlumniContributionDonationStatsDtoSource_Enum financeLedger =
      _$alumniContributionDonationStatsDtoSourceEnum_financeLedger;

  static Serializer<AlumniContributionDonationStatsDtoSource_Enum>
  get serializer => _$alumniContributionDonationStatsDtoSourceEnumSerializer;

  const AlumniContributionDonationStatsDtoSource_Enum._(String name)
    : super(name);

  static BuiltSet<AlumniContributionDonationStatsDtoSource_Enum> get values =>
      _$alumniContributionDonationStatsDtoSourceEnumValues;
  static AlumniContributionDonationStatsDtoSource_Enum valueOf(String name) =>
      _$alumniContributionDonationStatsDtoSourceEnumValueOf(name);
}
