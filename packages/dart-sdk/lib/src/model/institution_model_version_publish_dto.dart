//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_version_publish_dto.g.dart';

/// InstitutionModelVersionPublishDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency).
@BuiltValue()
abstract class InstitutionModelVersionPublishDto
    implements
        Built<
          InstitutionModelVersionPublishDto,
          InstitutionModelVersionPublishDtoBuilder
        > {
  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  InstitutionModelVersionPublishDto._();

  factory InstitutionModelVersionPublishDto([
    void updates(InstitutionModelVersionPublishDtoBuilder b),
  ]) = _$InstitutionModelVersionPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelVersionPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelVersionPublishDto> get serializer =>
      _$InstitutionModelVersionPublishDtoSerializer();
}

class _$InstitutionModelVersionPublishDtoSerializer
    implements PrimitiveSerializer<InstitutionModelVersionPublishDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelVersionPublishDto,
    _$InstitutionModelVersionPublishDto,
  ];

  @override
  final String wireName = r'InstitutionModelVersionPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelVersionPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelVersionPublishDto object, {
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
    required InstitutionModelVersionPublishDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelVersionPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelVersionPublishDtoBuilder();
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
