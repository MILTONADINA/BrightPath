//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_wire_prerequisite_draft_result_dto.g.dart';

/// AlumniWirePrerequisiteDraftResultDto
///
/// Properties:
/// * [id]
/// * [replayed]
@BuiltValue()
abstract class AlumniWirePrerequisiteDraftResultDto
    implements
        Built<AlumniWirePrerequisiteDraftResultDto,
            AlumniWirePrerequisiteDraftResultDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AlumniWirePrerequisiteDraftResultDto._();

  factory AlumniWirePrerequisiteDraftResultDto(
          [void updates(AlumniWirePrerequisiteDraftResultDtoBuilder b)]) =
      _$AlumniWirePrerequisiteDraftResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniWirePrerequisiteDraftResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniWirePrerequisiteDraftResultDto> get serializer =>
      _$AlumniWirePrerequisiteDraftResultDtoSerializer();
}

class _$AlumniWirePrerequisiteDraftResultDtoSerializer
    implements PrimitiveSerializer<AlumniWirePrerequisiteDraftResultDto> {
  @override
  final Iterable<Type> types = const [
    AlumniWirePrerequisiteDraftResultDto,
    _$AlumniWirePrerequisiteDraftResultDto
  ];

  @override
  final String wireName = r'AlumniWirePrerequisiteDraftResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniWirePrerequisiteDraftResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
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
    AlumniWirePrerequisiteDraftResultDto object, {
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
    required AlumniWirePrerequisiteDraftResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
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
  AlumniWirePrerequisiteDraftResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniWirePrerequisiteDraftResultDtoBuilder();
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
