//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_unlocking_edge_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_prerequisites_response_dto.g.dart';

/// LmsUnlockingPrerequisitesResponseDto
///
/// Properties:
/// * [courseId]
/// * [organizationId]
/// * [graphVersion] - Current graph version; send it as base_version when saving (0 = none).
/// * [edges]
/// * [savedBy] - Who saved the current version; null when none is saved.
/// * [savedAt] - When the current version was saved; null when none.
@BuiltValue()
abstract class LmsUnlockingPrerequisitesResponseDto
    implements
        Built<
          LmsUnlockingPrerequisitesResponseDto,
          LmsUnlockingPrerequisitesResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'course_id')
  String get courseId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Current graph version; send it as base_version when saving (0 = none).
  @BuiltValueField(wireName: r'graph_version')
  num get graphVersion;

  @BuiltValueField(wireName: r'edges')
  BuiltList<LmsUnlockingEdgeResponseDto> get edges;

  /// Who saved the current version; null when none is saved.
  @BuiltValueField(wireName: r'saved_by')
  String? get savedBy;

  /// When the current version was saved; null when none.
  @BuiltValueField(wireName: r'saved_at')
  DateTime? get savedAt;

  LmsUnlockingPrerequisitesResponseDto._();

  factory LmsUnlockingPrerequisitesResponseDto([
    void updates(LmsUnlockingPrerequisitesResponseDtoBuilder b),
  ]) = _$LmsUnlockingPrerequisitesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingPrerequisitesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingPrerequisitesResponseDto> get serializer =>
      _$LmsUnlockingPrerequisitesResponseDtoSerializer();
}

class _$LmsUnlockingPrerequisitesResponseDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingPrerequisitesResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingPrerequisitesResponseDto,
    _$LmsUnlockingPrerequisitesResponseDto,
  ];

  @override
  final String wireName = r'LmsUnlockingPrerequisitesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingPrerequisitesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'course_id';
    yield serializers.serialize(
      object.courseId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'graph_version';
    yield serializers.serialize(
      object.graphVersion,
      specifiedType: const FullType(num),
    );
    yield r'edges';
    yield serializers.serialize(
      object.edges,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsUnlockingEdgeResponseDto),
      ]),
    );
    yield r'saved_by';
    yield object.savedBy == null
        ? null
        : serializers.serialize(
            object.savedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'saved_at';
    yield object.savedAt == null
        ? null
        : serializers.serialize(
            object.savedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingPrerequisitesResponseDto object, {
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
    required LmsUnlockingPrerequisitesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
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
        case r'graph_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.graphVersion = valueDes;
          break;
        case r'edges':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsUnlockingEdgeResponseDto),
                    ]),
                  )
                  as BuiltList<LmsUnlockingEdgeResponseDto>;
          result.edges.replace(valueDes);
          break;
        case r'saved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.savedBy = valueDes;
          break;
        case r'saved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.savedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingPrerequisitesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingPrerequisitesResponseDtoBuilder();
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
