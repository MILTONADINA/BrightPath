//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hold_dto.g.dart';

/// HoldDto
///
/// Properties:
/// * [id]
/// * [purpose]
/// * [retentionAuthorityRef]
/// * [legalHold]
/// * [state]
/// * [placedAt]
/// * [releasedAt]
/// * [expiresAt] - Expiry from an approved retention value. Null while no published counseling policy version supplies retention (FR-005); a legal hold blocks expiry.
@BuiltValue()
abstract class HoldDto implements Built<HoldDto, HoldDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'retention_authority_ref')
  String get retentionAuthorityRef;

  @BuiltValueField(wireName: r'legal_hold')
  bool get legalHold;

  @BuiltValueField(wireName: r'state')
  HoldDtoStateEnum get state;
  // enum stateEnum {  ACTIVE,  RELEASED,  EXPIRED,  };

  @BuiltValueField(wireName: r'placed_at')
  DateTime get placedAt;

  @BuiltValueField(wireName: r'released_at')
  DateTime? get releasedAt;

  /// Expiry from an approved retention value. Null while no published counseling policy version supplies retention (FR-005); a legal hold blocks expiry.
  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  HoldDto._();

  factory HoldDto([void updates(HoldDtoBuilder b)]) = _$HoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(HoldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HoldDto> get serializer => _$HoldDtoSerializer();
}

class _$HoldDtoSerializer implements PrimitiveSerializer<HoldDto> {
  @override
  final Iterable<Type> types = const [HoldDto, _$HoldDto];

  @override
  final String wireName = r'HoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'retention_authority_ref';
    yield serializers.serialize(
      object.retentionAuthorityRef,
      specifiedType: const FullType(String),
    );
    yield r'legal_hold';
    yield serializers.serialize(
      object.legalHold,
      specifiedType: const FullType(bool),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(HoldDtoStateEnum),
    );
    yield r'placed_at';
    yield serializers.serialize(
      object.placedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'released_at';
    yield object.releasedAt == null
        ? null
        : serializers.serialize(
            object.releasedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    HoldDto object, {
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
    required HoldDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'retention_authority_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.retentionAuthorityRef = valueDes;
          break;
        case r'legal_hold':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.legalHold = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(HoldDtoStateEnum),
                  )
                  as HoldDtoStateEnum;
          result.state = valueDes;
          break;
        case r'placed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.placedAt = valueDes;
          break;
        case r'released_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.releasedAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  HoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HoldDtoBuilder();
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

class HoldDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const HoldDtoStateEnum ACTIVE = _$holdDtoStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'RELEASED')
  static const HoldDtoStateEnum RELEASED = _$holdDtoStateEnum_RELEASED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const HoldDtoStateEnum EXPIRED = _$holdDtoStateEnum_EXPIRED;

  static Serializer<HoldDtoStateEnum> get serializer =>
      _$holdDtoStateEnumSerializer;

  const HoldDtoStateEnum._(String name) : super(name);

  static BuiltSet<HoldDtoStateEnum> get values => _$holdDtoStateEnumValues;
  static HoldDtoStateEnum valueOf(String name) =>
      _$holdDtoStateEnumValueOf(name);
}
