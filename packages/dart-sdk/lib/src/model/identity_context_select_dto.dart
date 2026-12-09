//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_context_select_dto.g.dart';

/// IdentityContextSelectDto
///
/// Properties:
/// * [intentId]
/// * [organizationId] - Leaf school to select; omitted selects the tenant-wide context
@BuiltValue()
abstract class IdentityContextSelectDto
    implements
        Built<IdentityContextSelectDto, IdentityContextSelectDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school to select; omitted selects the tenant-wide context
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  IdentityContextSelectDto._();

  factory IdentityContextSelectDto([
    void updates(IdentityContextSelectDtoBuilder b),
  ]) = _$IdentityContextSelectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityContextSelectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityContextSelectDto> get serializer =>
      _$IdentityContextSelectDtoSerializer();
}

class _$IdentityContextSelectDtoSerializer
    implements PrimitiveSerializer<IdentityContextSelectDto> {
  @override
  final Iterable<Type> types = const [
    IdentityContextSelectDto,
    _$IdentityContextSelectDto,
  ];

  @override
  final String wireName = r'IdentityContextSelectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityContextSelectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityContextSelectDto object, {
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
    required IdentityContextSelectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityContextSelectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityContextSelectDtoBuilder();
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
