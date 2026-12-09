//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_activation_receipt_dto.g.dart';

/// DurableProcessActivationReceiptDto
///
/// Properties:
/// * [receiptId]
/// * [fromState]
/// * [toState]
/// * [outcome]
/// * [failureCode]
/// * [signers]
/// * [receiptRef]
/// * [committedAt]
@BuiltValue()
abstract class DurableProcessActivationReceiptDto
    implements
        Built<
          DurableProcessActivationReceiptDto,
          DurableProcessActivationReceiptDtoBuilder
        > {
  @BuiltValueField(wireName: r'receipt_id')
  String get receiptId;

  @BuiltValueField(wireName: r'from_state')
  DurableProcessActivationReceiptDtoFromStateEnum get fromState;
  // enum fromStateEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  @BuiltValueField(wireName: r'to_state')
  DurableProcessActivationReceiptDtoToStateEnum get toState;
  // enum toStateEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  @BuiltValueField(wireName: r'outcome')
  DurableProcessActivationReceiptDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  COMMITTED,  REJECTED,  };

  @BuiltValueField(wireName: r'failure_code')
  String? get failureCode;

  @BuiltValueField(wireName: r'signers')
  BuiltList<String> get signers;

  @BuiltValueField(wireName: r'receipt_ref')
  String get receiptRef;

  @BuiltValueField(wireName: r'committed_at')
  DateTime get committedAt;

  DurableProcessActivationReceiptDto._();

  factory DurableProcessActivationReceiptDto([
    void updates(DurableProcessActivationReceiptDtoBuilder b),
  ]) = _$DurableProcessActivationReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessActivationReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessActivationReceiptDto> get serializer =>
      _$DurableProcessActivationReceiptDtoSerializer();
}

class _$DurableProcessActivationReceiptDtoSerializer
    implements PrimitiveSerializer<DurableProcessActivationReceiptDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessActivationReceiptDto,
    _$DurableProcessActivationReceiptDto,
  ];

  @override
  final String wireName = r'DurableProcessActivationReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessActivationReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'receipt_id';
    yield serializers.serialize(
      object.receiptId,
      specifiedType: const FullType(String),
    );
    yield r'from_state';
    yield serializers.serialize(
      object.fromState,
      specifiedType: const FullType(
        DurableProcessActivationReceiptDtoFromStateEnum,
      ),
    );
    yield r'to_state';
    yield serializers.serialize(
      object.toState,
      specifiedType: const FullType(
        DurableProcessActivationReceiptDtoToStateEnum,
      ),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        DurableProcessActivationReceiptDtoOutcomeEnum,
      ),
    );
    if (object.failureCode != null) {
      yield r'failure_code';
      yield serializers.serialize(
        object.failureCode,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'signers';
    yield serializers.serialize(
      object.signers,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'receipt_ref';
    yield serializers.serialize(
      object.receiptRef,
      specifiedType: const FullType(String),
    );
    yield r'committed_at';
    yield serializers.serialize(
      object.committedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessActivationReceiptDto object, {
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
    required DurableProcessActivationReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        case r'from_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessActivationReceiptDtoFromStateEnum,
                    ),
                  )
                  as DurableProcessActivationReceiptDtoFromStateEnum;
          result.fromState = valueDes;
          break;
        case r'to_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessActivationReceiptDtoToStateEnum,
                    ),
                  )
                  as DurableProcessActivationReceiptDtoToStateEnum;
          result.toState = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessActivationReceiptDtoOutcomeEnum,
                    ),
                  )
                  as DurableProcessActivationReceiptDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'failure_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.failureCode = valueDes;
          break;
        case r'signers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.signers.replace(valueDes);
          break;
        case r'receipt_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptRef = valueDes;
          break;
        case r'committed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.committedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessActivationReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessActivationReceiptDtoBuilder();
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

class DurableProcessActivationReceiptDtoFromStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const DurableProcessActivationReceiptDtoFromStateEnum DISABLED =
      _$durableProcessActivationReceiptDtoFromStateEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const DurableProcessActivationReceiptDtoFromStateEnum STAGED =
      _$durableProcessActivationReceiptDtoFromStateEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const DurableProcessActivationReceiptDtoFromStateEnum ENABLED =
      _$durableProcessActivationReceiptDtoFromStateEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DurableProcessActivationReceiptDtoFromStateEnum SUSPENDED =
      _$durableProcessActivationReceiptDtoFromStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const DurableProcessActivationReceiptDtoFromStateEnum REVOKED =
      _$durableProcessActivationReceiptDtoFromStateEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const DurableProcessActivationReceiptDtoFromStateEnum EXPIRED =
      _$durableProcessActivationReceiptDtoFromStateEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const DurableProcessActivationReceiptDtoFromStateEnum SUPERSEDED =
      _$durableProcessActivationReceiptDtoFromStateEnum_SUPERSEDED;

  static Serializer<DurableProcessActivationReceiptDtoFromStateEnum>
  get serializer => _$durableProcessActivationReceiptDtoFromStateEnumSerializer;

  const DurableProcessActivationReceiptDtoFromStateEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessActivationReceiptDtoFromStateEnum> get values =>
      _$durableProcessActivationReceiptDtoFromStateEnumValues;
  static DurableProcessActivationReceiptDtoFromStateEnum valueOf(String name) =>
      _$durableProcessActivationReceiptDtoFromStateEnumValueOf(name);
}

class DurableProcessActivationReceiptDtoToStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const DurableProcessActivationReceiptDtoToStateEnum DISABLED =
      _$durableProcessActivationReceiptDtoToStateEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const DurableProcessActivationReceiptDtoToStateEnum STAGED =
      _$durableProcessActivationReceiptDtoToStateEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const DurableProcessActivationReceiptDtoToStateEnum ENABLED =
      _$durableProcessActivationReceiptDtoToStateEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DurableProcessActivationReceiptDtoToStateEnum SUSPENDED =
      _$durableProcessActivationReceiptDtoToStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const DurableProcessActivationReceiptDtoToStateEnum REVOKED =
      _$durableProcessActivationReceiptDtoToStateEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const DurableProcessActivationReceiptDtoToStateEnum EXPIRED =
      _$durableProcessActivationReceiptDtoToStateEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const DurableProcessActivationReceiptDtoToStateEnum SUPERSEDED =
      _$durableProcessActivationReceiptDtoToStateEnum_SUPERSEDED;

  static Serializer<DurableProcessActivationReceiptDtoToStateEnum>
  get serializer => _$durableProcessActivationReceiptDtoToStateEnumSerializer;

  const DurableProcessActivationReceiptDtoToStateEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessActivationReceiptDtoToStateEnum> get values =>
      _$durableProcessActivationReceiptDtoToStateEnumValues;
  static DurableProcessActivationReceiptDtoToStateEnum valueOf(String name) =>
      _$durableProcessActivationReceiptDtoToStateEnumValueOf(name);
}

class DurableProcessActivationReceiptDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMMITTED')
  static const DurableProcessActivationReceiptDtoOutcomeEnum COMMITTED =
      _$durableProcessActivationReceiptDtoOutcomeEnum_COMMITTED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const DurableProcessActivationReceiptDtoOutcomeEnum REJECTED =
      _$durableProcessActivationReceiptDtoOutcomeEnum_REJECTED;

  static Serializer<DurableProcessActivationReceiptDtoOutcomeEnum>
  get serializer => _$durableProcessActivationReceiptDtoOutcomeEnumSerializer;

  const DurableProcessActivationReceiptDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessActivationReceiptDtoOutcomeEnum> get values =>
      _$durableProcessActivationReceiptDtoOutcomeEnumValues;
  static DurableProcessActivationReceiptDtoOutcomeEnum valueOf(String name) =>
      _$durableProcessActivationReceiptDtoOutcomeEnumValueOf(name);
}
