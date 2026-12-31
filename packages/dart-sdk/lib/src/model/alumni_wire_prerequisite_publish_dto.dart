//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_wire_prerequisite_publish_dto.g.dart';

/// AlumniWirePrerequisitePublishDto
///
/// Properties:
/// * [organizationId]
@BuiltValue()
abstract class AlumniWirePrerequisitePublishDto
    implements
        Built<AlumniWirePrerequisitePublishDto,
            AlumniWirePrerequisitePublishDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  AlumniWirePrerequisitePublishDto._();

  factory AlumniWirePrerequisitePublishDto(
          [void updates(AlumniWirePrerequisitePublishDtoBuilder b)]) =
      _$AlumniWirePrerequisitePublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniWirePrerequisitePublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniWirePrerequisitePublishDto> get serializer =>
      _$AlumniWirePrerequisitePublishDtoSerializer();
}

class _$AlumniWirePrerequisitePublishDtoSerializer
    implements PrimitiveSerializer<AlumniWirePrerequisitePublishDto> {
  @override
  final Iterable<Type> types = const [
    AlumniWirePrerequisitePublishDto,
    _$AlumniWirePrerequisitePublishDto
  ];

  @override
  final String wireName = r'AlumniWirePrerequisitePublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniWirePrerequisitePublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniWirePrerequisitePublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniWirePrerequisitePublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  AlumniWirePrerequisitePublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniWirePrerequisitePublishDtoBuilder();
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
