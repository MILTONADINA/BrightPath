//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_release_place_dto.g.dart';

/// TertiaryReleasePlaceDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [releaseRef] - Identifier of the one released place
@BuiltValue()
abstract class TertiaryReleasePlaceDto
    implements Built<TertiaryReleasePlaceDto, TertiaryReleasePlaceDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Identifier of the one released place
  @BuiltValueField(wireName: r'release_ref')
  String get releaseRef;

  TertiaryReleasePlaceDto._();

  factory TertiaryReleasePlaceDto([
    void updates(TertiaryReleasePlaceDtoBuilder b),
  ]) = _$TertiaryReleasePlaceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryReleasePlaceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryReleasePlaceDto> get serializer =>
      _$TertiaryReleasePlaceDtoSerializer();
}

class _$TertiaryReleasePlaceDtoSerializer
    implements PrimitiveSerializer<TertiaryReleasePlaceDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryReleasePlaceDto,
    _$TertiaryReleasePlaceDto,
  ];

  @override
  final String wireName = r'TertiaryReleasePlaceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryReleasePlaceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'release_ref';
    yield serializers.serialize(
      object.releaseRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryReleasePlaceDto object, {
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
    required TertiaryReleasePlaceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'release_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.releaseRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryReleasePlaceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryReleasePlaceDtoBuilder();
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
