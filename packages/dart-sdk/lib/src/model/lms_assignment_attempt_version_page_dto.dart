//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_assignment_page_meta_dto.dart';
import 'package:brightpath_api/src/model/lms_assignment_attempt_version_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_attempt_version_page_dto.g.dart';

/// LmsAssignmentAttemptVersionPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LmsAssignmentAttemptVersionPageDto
    implements
        Built<
          LmsAssignmentAttemptVersionPageDto,
          LmsAssignmentAttemptVersionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LmsAssignmentAttemptVersionViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  LmsAssignmentPageMetaDto get meta;

  LmsAssignmentAttemptVersionPageDto._();

  factory LmsAssignmentAttemptVersionPageDto([
    void updates(LmsAssignmentAttemptVersionPageDtoBuilder b),
  ]) = _$LmsAssignmentAttemptVersionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentAttemptVersionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentAttemptVersionPageDto> get serializer =>
      _$LmsAssignmentAttemptVersionPageDtoSerializer();
}

class _$LmsAssignmentAttemptVersionPageDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentAttemptVersionPageDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentAttemptVersionPageDto,
    _$LmsAssignmentAttemptVersionPageDto,
  ];

  @override
  final String wireName = r'LmsAssignmentAttemptVersionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentAttemptVersionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LmsAssignmentAttemptVersionViewDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LmsAssignmentPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentAttemptVersionPageDto object, {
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
    required LmsAssignmentAttemptVersionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsAssignmentAttemptVersionViewDto),
                    ]),
                  )
                  as BuiltList<LmsAssignmentAttemptVersionViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsAssignmentPageMetaDto),
                  )
                  as LmsAssignmentPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentAttemptVersionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentAttemptVersionPageDtoBuilder();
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
