//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'typed_offline_envelope_authority_dto.g.dart';

/// TypedOfflineEnvelopeAuthorityDto
///
/// Properties:
/// * [catalogueOperationId]
@BuiltValue()
abstract class TypedOfflineEnvelopeAuthorityDto
    implements
        Built<
          TypedOfflineEnvelopeAuthorityDto,
          TypedOfflineEnvelopeAuthorityDtoBuilder
        > {
  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  TypedOfflineEnvelopeAuthorityDto._();

  factory TypedOfflineEnvelopeAuthorityDto([
    void updates(TypedOfflineEnvelopeAuthorityDtoBuilder b),
  ]) = _$TypedOfflineEnvelopeAuthorityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TypedOfflineEnvelopeAuthorityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TypedOfflineEnvelopeAuthorityDto> get serializer =>
      _$TypedOfflineEnvelopeAuthorityDtoSerializer();
}

class _$TypedOfflineEnvelopeAuthorityDtoSerializer
    implements PrimitiveSerializer<TypedOfflineEnvelopeAuthorityDto> {
  @override
  final Iterable<Type> types = const [
    TypedOfflineEnvelopeAuthorityDto,
    _$TypedOfflineEnvelopeAuthorityDto,
  ];

  @override
  final String wireName = r'TypedOfflineEnvelopeAuthorityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TypedOfflineEnvelopeAuthorityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TypedOfflineEnvelopeAuthorityDto object, {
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
    required TypedOfflineEnvelopeAuthorityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TypedOfflineEnvelopeAuthorityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TypedOfflineEnvelopeAuthorityDtoBuilder();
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
