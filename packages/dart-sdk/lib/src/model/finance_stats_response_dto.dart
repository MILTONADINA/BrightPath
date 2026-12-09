//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_stats_response_dto.g.dart';

/// FinanceStatsResponseDto
///
/// Properties:
/// * [currency]
/// * [totalInvoiced]
/// * [totalCollected]
/// * [totalPending]
/// * [totalInvoices]
/// * [paidCount]
/// * [pendingCount]
/// * [overdueCount]
@BuiltValue()
abstract class FinanceStatsResponseDto
    implements Built<FinanceStatsResponseDto, FinanceStatsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'totalInvoiced')
  String get totalInvoiced;

  @BuiltValueField(wireName: r'totalCollected')
  String get totalCollected;

  @BuiltValueField(wireName: r'totalPending')
  String get totalPending;

  @BuiltValueField(wireName: r'totalInvoices')
  int get totalInvoices;

  @BuiltValueField(wireName: r'paidCount')
  int get paidCount;

  @BuiltValueField(wireName: r'pendingCount')
  int get pendingCount;

  @BuiltValueField(wireName: r'overdueCount')
  int get overdueCount;

  FinanceStatsResponseDto._();

  factory FinanceStatsResponseDto([
    void updates(FinanceStatsResponseDtoBuilder b),
  ]) = _$FinanceStatsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceStatsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceStatsResponseDto> get serializer =>
      _$FinanceStatsResponseDtoSerializer();
}

class _$FinanceStatsResponseDtoSerializer
    implements PrimitiveSerializer<FinanceStatsResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceStatsResponseDto,
    _$FinanceStatsResponseDto,
  ];

  @override
  final String wireName = r'FinanceStatsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceStatsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'totalInvoiced';
    yield serializers.serialize(
      object.totalInvoiced,
      specifiedType: const FullType(String),
    );
    yield r'totalCollected';
    yield serializers.serialize(
      object.totalCollected,
      specifiedType: const FullType(String),
    );
    yield r'totalPending';
    yield serializers.serialize(
      object.totalPending,
      specifiedType: const FullType(String),
    );
    yield r'totalInvoices';
    yield serializers.serialize(
      object.totalInvoices,
      specifiedType: const FullType(int),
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
    FinanceStatsResponseDto object, {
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
    required FinanceStatsResponseDtoBuilder result,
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
        case r'totalInvoiced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalInvoiced = valueDes;
          break;
        case r'totalCollected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalCollected = valueDes;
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
        case r'totalInvoices':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.totalInvoices = valueDes;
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
  FinanceStatsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceStatsResponseDtoBuilder();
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
