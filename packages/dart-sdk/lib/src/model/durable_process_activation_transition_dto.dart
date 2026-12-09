//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_activation_transition_dto.g.dart';

/// DurableProcessActivationTransitionDto
///
/// Properties:
/// * [toState]
/// * [manifestDigest]
/// * [receiptRef] - Reference to the signed transition receipt/envelope
/// * [intentId]
@BuiltValue()
abstract class DurableProcessActivationTransitionDto
    implements
        Built<
          DurableProcessActivationTransitionDto,
          DurableProcessActivationTransitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'to_state')
  DurableProcessActivationTransitionDtoToStateEnum get toState;
  // enum toStateEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  @BuiltValueField(wireName: r'manifest_digest')
  String get manifestDigest;

  /// Reference to the signed transition receipt/envelope
  @BuiltValueField(wireName: r'receipt_ref')
  String get receiptRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DurableProcessActivationTransitionDto._();

  factory DurableProcessActivationTransitionDto([
    void updates(DurableProcessActivationTransitionDtoBuilder b),
  ]) = _$DurableProcessActivationTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessActivationTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessActivationTransitionDto> get serializer =>
      _$DurableProcessActivationTransitionDtoSerializer();
}

class _$DurableProcessActivationTransitionDtoSerializer
    implements PrimitiveSerializer<DurableProcessActivationTransitionDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessActivationTransitionDto,
    _$DurableProcessActivationTransitionDto,
  ];

  @override
  final String wireName = r'DurableProcessActivationTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessActivationTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'to_state';
    yield serializers.serialize(
      object.toState,
      specifiedType: const FullType(
        DurableProcessActivationTransitionDtoToStateEnum,
      ),
    );
    yield r'manifest_digest';
    yield serializers.serialize(
      object.manifestDigest,
      specifiedType: const FullType(String),
    );
    yield r'receipt_ref';
    yield serializers.serialize(
      object.receiptRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessActivationTransitionDto object, {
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
    required DurableProcessActivationTransitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'to_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessActivationTransitionDtoToStateEnum,
                    ),
                  )
                  as DurableProcessActivationTransitionDtoToStateEnum;
          result.toState = valueDes;
          break;
        case r'manifest_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifestDigest = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessActivationTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessActivationTransitionDtoBuilder();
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

class DurableProcessActivationTransitionDtoToStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const DurableProcessActivationTransitionDtoToStateEnum DISABLED =
      _$durableProcessActivationTransitionDtoToStateEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const DurableProcessActivationTransitionDtoToStateEnum STAGED =
      _$durableProcessActivationTransitionDtoToStateEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const DurableProcessActivationTransitionDtoToStateEnum ENABLED =
      _$durableProcessActivationTransitionDtoToStateEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DurableProcessActivationTransitionDtoToStateEnum SUSPENDED =
      _$durableProcessActivationTransitionDtoToStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const DurableProcessActivationTransitionDtoToStateEnum REVOKED =
      _$durableProcessActivationTransitionDtoToStateEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const DurableProcessActivationTransitionDtoToStateEnum EXPIRED =
      _$durableProcessActivationTransitionDtoToStateEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const DurableProcessActivationTransitionDtoToStateEnum SUPERSEDED =
      _$durableProcessActivationTransitionDtoToStateEnum_SUPERSEDED;

  static Serializer<DurableProcessActivationTransitionDtoToStateEnum>
  get serializer =>
      _$durableProcessActivationTransitionDtoToStateEnumSerializer;

  const DurableProcessActivationTransitionDtoToStateEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessActivationTransitionDtoToStateEnum>
  get values => _$durableProcessActivationTransitionDtoToStateEnumValues;
  static DurableProcessActivationTransitionDtoToStateEnum valueOf(
    String name,
  ) => _$durableProcessActivationTransitionDtoToStateEnumValueOf(name);
}
