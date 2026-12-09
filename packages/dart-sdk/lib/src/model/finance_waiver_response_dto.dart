//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_waiver_response_dto.g.dart';

/// FinanceWaiverResponseDto
///
/// Properties:
/// * [id]
/// * [invoiceId]
/// * [amount]
/// * [currency]
/// * [status]
/// * [version]
/// * [kind] - Always \"waiver\": a waiver is never cash or provider settlement
@BuiltValue()
abstract class FinanceWaiverResponseDto
    implements
        Built<FinanceWaiverResponseDto, FinanceWaiverResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  FinanceWaiverResponseDtoStatusEnum get status;
  // enum statusEnum {  requested,  applied,  rejected,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  /// Always \"waiver\": a waiver is never cash or provider settlement
  @BuiltValueField(wireName: r'kind')
  String get kind;

  FinanceWaiverResponseDto._();

  factory FinanceWaiverResponseDto([
    void updates(FinanceWaiverResponseDtoBuilder b),
  ]) = _$FinanceWaiverResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceWaiverResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceWaiverResponseDto> get serializer =>
      _$FinanceWaiverResponseDtoSerializer();
}

class _$FinanceWaiverResponseDtoSerializer
    implements PrimitiveSerializer<FinanceWaiverResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceWaiverResponseDto,
    _$FinanceWaiverResponseDto,
  ];

  @override
  final String wireName = r'FinanceWaiverResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceWaiverResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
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
      specifiedType: const FullType(FinanceWaiverResponseDtoStatusEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceWaiverResponseDto object, {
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
    required FinanceWaiverResponseDtoBuilder result,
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
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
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
                      FinanceWaiverResponseDtoStatusEnum,
                    ),
                  )
                  as FinanceWaiverResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceWaiverResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceWaiverResponseDtoBuilder();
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

class FinanceWaiverResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'requested')
  static const FinanceWaiverResponseDtoStatusEnum requested =
      _$financeWaiverResponseDtoStatusEnum_requested;
  @BuiltValueEnumConst(wireName: r'applied')
  static const FinanceWaiverResponseDtoStatusEnum applied =
      _$financeWaiverResponseDtoStatusEnum_applied;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const FinanceWaiverResponseDtoStatusEnum rejected =
      _$financeWaiverResponseDtoStatusEnum_rejected;

  static Serializer<FinanceWaiverResponseDtoStatusEnum> get serializer =>
      _$financeWaiverResponseDtoStatusEnumSerializer;

  const FinanceWaiverResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<FinanceWaiverResponseDtoStatusEnum> get values =>
      _$financeWaiverResponseDtoStatusEnumValues;
  static FinanceWaiverResponseDtoStatusEnum valueOf(String name) =>
      _$financeWaiverResponseDtoStatusEnumValueOf(name);
}
