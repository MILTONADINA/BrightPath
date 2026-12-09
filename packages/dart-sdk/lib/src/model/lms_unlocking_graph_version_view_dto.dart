//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_graph_version_view_dto.g.dart';

/// LmsUnlockingGraphVersionViewDto
///
/// Properties:
/// * [graphVersion]
/// * [courseId]
@BuiltValue()
abstract class LmsUnlockingGraphVersionViewDto
    implements
        Built<
          LmsUnlockingGraphVersionViewDto,
          LmsUnlockingGraphVersionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'graph_version')
  int get graphVersion;

  @BuiltValueField(wireName: r'course_id')
  String get courseId;

  LmsUnlockingGraphVersionViewDto._();

  factory LmsUnlockingGraphVersionViewDto([
    void updates(LmsUnlockingGraphVersionViewDtoBuilder b),
  ]) = _$LmsUnlockingGraphVersionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingGraphVersionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingGraphVersionViewDto> get serializer =>
      _$LmsUnlockingGraphVersionViewDtoSerializer();
}

class _$LmsUnlockingGraphVersionViewDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingGraphVersionViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingGraphVersionViewDto,
    _$LmsUnlockingGraphVersionViewDto,
  ];

  @override
  final String wireName = r'LmsUnlockingGraphVersionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingGraphVersionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'graph_version';
    yield serializers.serialize(
      object.graphVersion,
      specifiedType: const FullType(int),
    );
    yield r'course_id';
    yield serializers.serialize(
      object.courseId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingGraphVersionViewDto object, {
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
    required LmsUnlockingGraphVersionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'graph_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.graphVersion = valueDes;
          break;
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingGraphVersionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingGraphVersionViewDtoBuilder();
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
