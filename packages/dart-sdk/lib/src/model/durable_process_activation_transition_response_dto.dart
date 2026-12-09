//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/durable_process_activation_receipt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_activation_transition_response_dto.g.dart';

/// DurableProcessActivationTransitionResponseDto
///
/// Properties:
/// * [profileId]
/// * [manifestDigest]
/// * [state]
/// * [receipt]
/// * [replayed] - True when this is a replay of a committed intent
@BuiltValue()
abstract class DurableProcessActivationTransitionResponseDto
    implements
        Built<
          DurableProcessActivationTransitionResponseDto,
          DurableProcessActivationTransitionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'profile_id')
  String get profileId;

  @BuiltValueField(wireName: r'manifest_digest')
  String get manifestDigest;

  @BuiltValueField(wireName: r'state')
  DurableProcessActivationTransitionResponseDtoStateEnum get state;
  // enum stateEnum {  DISABLED,  STAGED,  ENABLED,  SUSPENDED,  REVOKED,  EXPIRED,  SUPERSEDED,  };

  @BuiltValueField(wireName: r'receipt')
  DurableProcessActivationReceiptDto get receipt;

  /// True when this is a replay of a committed intent
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  DurableProcessActivationTransitionResponseDto._();

  factory DurableProcessActivationTransitionResponseDto([
    void updates(DurableProcessActivationTransitionResponseDtoBuilder b),
  ]) = _$DurableProcessActivationTransitionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    DurableProcessActivationTransitionResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessActivationTransitionResponseDto>
  get serializer => _$DurableProcessActivationTransitionResponseDtoSerializer();
}

class _$DurableProcessActivationTransitionResponseDtoSerializer
    implements
        PrimitiveSerializer<DurableProcessActivationTransitionResponseDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessActivationTransitionResponseDto,
    _$DurableProcessActivationTransitionResponseDto,
  ];

  @override
  final String wireName = r'DurableProcessActivationTransitionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessActivationTransitionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'profile_id';
    yield serializers.serialize(
      object.profileId,
      specifiedType: const FullType(String),
    );
    yield r'manifest_digest';
    yield serializers.serialize(
      object.manifestDigest,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        DurableProcessActivationTransitionResponseDtoStateEnum,
      ),
    );
    yield r'receipt';
    yield serializers.serialize(
      object.receipt,
      specifiedType: const FullType(DurableProcessActivationReceiptDto),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessActivationTransitionResponseDto object, {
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
    required DurableProcessActivationTransitionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'profile_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.profileId = valueDes;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessActivationTransitionResponseDtoStateEnum,
                    ),
                  )
                  as DurableProcessActivationTransitionResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'receipt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessActivationReceiptDto,
                    ),
                  )
                  as DurableProcessActivationReceiptDto;
          result.receipt.replace(valueDes);
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessActivationTransitionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessActivationTransitionResponseDtoBuilder();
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

class DurableProcessActivationTransitionResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DISABLED')
  static const DurableProcessActivationTransitionResponseDtoStateEnum DISABLED =
      _$durableProcessActivationTransitionResponseDtoStateEnum_DISABLED;
  @BuiltValueEnumConst(wireName: r'STAGED')
  static const DurableProcessActivationTransitionResponseDtoStateEnum STAGED =
      _$durableProcessActivationTransitionResponseDtoStateEnum_STAGED;
  @BuiltValueEnumConst(wireName: r'ENABLED')
  static const DurableProcessActivationTransitionResponseDtoStateEnum ENABLED =
      _$durableProcessActivationTransitionResponseDtoStateEnum_ENABLED;
  @BuiltValueEnumConst(wireName: r'SUSPENDED')
  static const DurableProcessActivationTransitionResponseDtoStateEnum
  SUSPENDED =
      _$durableProcessActivationTransitionResponseDtoStateEnum_SUSPENDED;
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const DurableProcessActivationTransitionResponseDtoStateEnum REVOKED =
      _$durableProcessActivationTransitionResponseDtoStateEnum_REVOKED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const DurableProcessActivationTransitionResponseDtoStateEnum EXPIRED =
      _$durableProcessActivationTransitionResponseDtoStateEnum_EXPIRED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const DurableProcessActivationTransitionResponseDtoStateEnum
  SUPERSEDED =
      _$durableProcessActivationTransitionResponseDtoStateEnum_SUPERSEDED;

  static Serializer<DurableProcessActivationTransitionResponseDtoStateEnum>
  get serializer =>
      _$durableProcessActivationTransitionResponseDtoStateEnumSerializer;

  const DurableProcessActivationTransitionResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<DurableProcessActivationTransitionResponseDtoStateEnum>
  get values => _$durableProcessActivationTransitionResponseDtoStateEnumValues;
  static DurableProcessActivationTransitionResponseDtoStateEnum valueOf(
    String name,
  ) => _$durableProcessActivationTransitionResponseDtoStateEnumValueOf(name);
}
