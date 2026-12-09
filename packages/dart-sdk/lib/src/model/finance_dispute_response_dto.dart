//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_dispute_response_dto.g.dart';

/// FinanceDisputeResponseDto
///
/// Properties:
/// * [id]
/// * [paymentId]
/// * [amount]
/// * [currency]
/// * [status]
/// * [version]
/// * [responseDeadline]
/// * [settlementUnchanged] - Settlement truth is never edited by a dispute transition
@BuiltValue()
abstract class FinanceDisputeResponseDto
    implements
        Built<FinanceDisputeResponseDto, FinanceDisputeResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'payment_id')
  String get paymentId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  FinanceDisputeResponseDtoStatusEnum get status;
  // enum statusEnum {  open,  upheld,  rejected,  withdrawn,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'response_deadline')
  Date? get responseDeadline;

  /// Settlement truth is never edited by a dispute transition
  @BuiltValueField(wireName: r'settlement_unchanged')
  bool get settlementUnchanged;

  FinanceDisputeResponseDto._();

  factory FinanceDisputeResponseDto([
    void updates(FinanceDisputeResponseDtoBuilder b),
  ]) = _$FinanceDisputeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceDisputeResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceDisputeResponseDto> get serializer =>
      _$FinanceDisputeResponseDtoSerializer();
}

class _$FinanceDisputeResponseDtoSerializer
    implements PrimitiveSerializer<FinanceDisputeResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceDisputeResponseDto,
    _$FinanceDisputeResponseDto,
  ];

  @override
  final String wireName = r'FinanceDisputeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceDisputeResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'payment_id';
    yield serializers.serialize(
      object.paymentId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(FinanceDisputeResponseDtoStatusEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.responseDeadline != null) {
      yield r'response_deadline';
      yield serializers.serialize(
        object.responseDeadline,
        specifiedType: const FullType.nullable(Date),
      );
    }
    yield r'settlement_unchanged';
    yield serializers.serialize(
      object.settlementUnchanged,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceDisputeResponseDto object, {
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
    required FinanceDisputeResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'payment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.paymentId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceDisputeResponseDtoStatusEnum,
                    ),
                  )
                  as FinanceDisputeResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'response_deadline':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.responseDeadline = valueDes;
          break;
        case r'settlement_unchanged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.settlementUnchanged = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceDisputeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceDisputeResponseDtoBuilder();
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

class FinanceDisputeResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const FinanceDisputeResponseDtoStatusEnum open =
      _$financeDisputeResponseDtoStatusEnum_open;
  @BuiltValueEnumConst(wireName: r'upheld')
  static const FinanceDisputeResponseDtoStatusEnum upheld =
      _$financeDisputeResponseDtoStatusEnum_upheld;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const FinanceDisputeResponseDtoStatusEnum rejected =
      _$financeDisputeResponseDtoStatusEnum_rejected;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const FinanceDisputeResponseDtoStatusEnum withdrawn =
      _$financeDisputeResponseDtoStatusEnum_withdrawn;

  static Serializer<FinanceDisputeResponseDtoStatusEnum> get serializer =>
      _$financeDisputeResponseDtoStatusEnumSerializer;

  const FinanceDisputeResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<FinanceDisputeResponseDtoStatusEnum> get values =>
      _$financeDisputeResponseDtoStatusEnumValues;
  static FinanceDisputeResponseDtoStatusEnum valueOf(String name) =>
      _$financeDisputeResponseDtoStatusEnumValueOf(name);
}
