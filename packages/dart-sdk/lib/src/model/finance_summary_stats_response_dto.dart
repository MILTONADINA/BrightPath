//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_summary_stats_response_dto.g.dart';

/// FinanceSummaryStatsResponseDto
///
/// Properties:
/// * [currency]
/// * [totalRevenue]
/// * [totalPending]
/// * [totalOutstanding]
/// * [paidCount]
/// * [pendingCount]
/// * [overdueCount]
@BuiltValue()
abstract class FinanceSummaryStatsResponseDto
    implements
        Built<
          FinanceSummaryStatsResponseDto,
          FinanceSummaryStatsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'totalRevenue')
  String get totalRevenue;

  @BuiltValueField(wireName: r'totalPending')
  String get totalPending;

  @BuiltValueField(wireName: r'totalOutstanding')
  String get totalOutstanding;

  @BuiltValueField(wireName: r'paidCount')
  int get paidCount;

  @BuiltValueField(wireName: r'pendingCount')
  int get pendingCount;

  @BuiltValueField(wireName: r'overdueCount')
  int get overdueCount;

  FinanceSummaryStatsResponseDto._();

  factory FinanceSummaryStatsResponseDto([
    void updates(FinanceSummaryStatsResponseDtoBuilder b),
  ]) = _$FinanceSummaryStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceSummaryStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceSummaryStatsResponseDto> get serializer =>
      _$FinanceSummaryStatsResponseDtoSerializer();
}

class _$FinanceSummaryStatsResponseDtoSerializer
    implements PrimitiveSerializer<FinanceSummaryStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceSummaryStatsResponseDto,
    _$FinanceSummaryStatsResponseDto,
  ];

  @override
  final String wireName = r'FinanceSummaryStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceSummaryStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'totalRevenue';
    yield serializers.serialize(
      object.totalRevenue,
      specifiedType: const FullType(String),
    );
    yield r'totalPending';
    yield serializers.serialize(
      object.totalPending,
      specifiedType: const FullType(String),
    );
    yield r'totalOutstanding';
    yield serializers.serialize(
      object.totalOutstanding,
      specifiedType: const FullType(String),
    );
    yield r'paidCount';
    yield serializers.serialize(
      object.paidCount,
      specifiedType: const FullType(int),
    );
    yield r'pendingCount';
    yield serializers.serialize(
      object.pendingCount,
      specifiedType: const FullType(int),
    );
    yield r'overdueCount';
    yield serializers.serialize(
      object.overdueCount,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceSummaryStatsResponseDto object, {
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
    required FinanceSummaryStatsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'totalRevenue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalRevenue = valueDes;
          break;
        case r'totalPending':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalPending = valueDes;
          break;
        case r'totalOutstanding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalOutstanding = valueDes;
          break;
        case r'paidCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.paidCount = valueDes;
          break;
        case r'pendingCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.pendingCount = valueDes;
          break;
        case r'overdueCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.overdueCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceSummaryStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceSummaryStatsResponseDtoBuilder();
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
